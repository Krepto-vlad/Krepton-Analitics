import { INDEX_COMPARISON_SHARE_EPSILON, SPLIT_OVERSHOOT_FRACTION } from '../constants.js';
import { roundMoney } from './currencyConversionService.js';

export interface IndexComparisonFlow {
  date: string;
  type: 'BUY' | 'SELL' | 'SPLIT';
  ticker: string;
  shares: number;
  /** Notional in the display currency, using the trade price. */
  amount: number;
}

export interface IndexComparisonPoint {
  time: string;
  portfolioValue: number;
  indexValue: number;
}

export interface IndexComparisonSeries {
  points: IndexComparisonPoint[];
  /** New money put into stocks. The index row uses the same cash. */
  invested: number;
}

interface Holdings {
  sharesByTicker: Map<string, number>;
  cash: number;
}

interface IndexShadow {
  units: number;
  cash: number;
}

/** Same-day sales are applied before buys so the sale can fund that day's purchase. */
const FLOW_TYPE_RANK = { SELL: 0, SPLIT: 1, BUY: 2 } as const;

function flowSort(left: IndexComparisonFlow, right: IndexComparisonFlow): number {
  if (left.date !== right.date) {
    return left.date < right.date ? -1 : 1;
  }

  if (left.type !== right.type) {
    return FLOW_TYPE_RANK[left.type] - FLOW_TYPE_RANK[right.type];
  }

  return left.ticker < right.ticker ? -1 : left.ticker > right.ticker ? 1 : 0;
}

function applySplit(holdings: Holdings, flow: IndexComparisonFlow): void {
  const owned = holdings.sharesByTicker.get(flow.ticker) ?? 0;
  if (owned <= INDEX_COMPARISON_SHARE_EPSILON) {
    return;
  }

  const nextShares = owned + flow.shares;
  if (
    nextShares < -INDEX_COMPARISON_SHARE_EPSILON &&
    Math.abs(nextShares) > owned * SPLIT_OVERSHOOT_FRACTION
  ) {
    return;
  }

  if (nextShares <= INDEX_COMPARISON_SHARE_EPSILON) {
    holdings.sharesByTicker.delete(flow.ticker);
    return;
  }

  holdings.sharesByTicker.set(flow.ticker, nextShares);
}

function sharesOwned(holdings: Holdings, ticker: string): number {
  return holdings.sharesByTicker.get(ticker) ?? 0;
}

/**
 * Removes only shares the line still holds.
 * A sale with nothing to close adds no cash. A sale larger than the lot closes the lot
 * and books proceeds for the shares that were actually there.
 */
function applySell(
  holdings: Holdings,
  shadow: IndexShadow,
  flow: IndexComparisonFlow,
  indexPrice: number
): void {
  const owned = sharesOwned(holdings, flow.ticker);
  if (owned <= INDEX_COMPARISON_SHARE_EPSILON || flow.shares <= INDEX_COMPARISON_SHARE_EPSILON) {
    return;
  }

  const soldShares = Math.min(owned, flow.shares);
  const remaining = owned - soldShares;
  if (remaining <= INDEX_COMPARISON_SHARE_EPSILON) {
    holdings.sharesByTicker.delete(flow.ticker);
  } else {
    holdings.sharesByTicker.set(flow.ticker, remaining);
  }

  const proceeds = flow.amount * (soldShares / flow.shares);
  holdings.cash += proceeds;

  if (indexPrice <= 0) {
    return;
  }

  const raised = Math.min(proceeds, shadow.units * indexPrice);
  shadow.units -= raised / indexPrice;
  if (shadow.units <= INDEX_COMPARISON_SHARE_EPSILON) {
    shadow.units = 0;
  }
  shadow.cash += raised;
}

function unsoldRemainder(
  flow: IndexComparisonFlow,
  soldShares: number
): IndexComparisonFlow | null {
  const leftoverShares = flow.shares - soldShares;
  if (leftoverShares <= INDEX_COMPARISON_SHARE_EPSILON) {
    return null;
  }

  return {
    ...flow,
    shares: leftoverShares,
    amount: flow.amount * (leftoverShares / flow.shares),
  };
}

function applyBuy(
  holdings: Holdings,
  shadow: IndexShadow,
  flow: IndexComparisonFlow,
  indexPrice: number
): number {
  holdings.sharesByTicker.set(
    flow.ticker,
    (holdings.sharesByTicker.get(flow.ticker) ?? 0) + flow.shares
  );

  const fromRealCash = Math.min(holdings.cash, flow.amount);
  const externalMoney = flow.amount - fromRealCash;
  holdings.cash -= fromRealCash;

  const reinvested = Math.min(shadow.cash, fromRealCash);
  shadow.cash -= reinvested;

  if (indexPrice > 0) {
    shadow.units += (reinvested + externalMoney) / indexPrice;
  }

  return externalMoney;
}

/**
 * Splits change the lot first. Sales of shares already held raise cash before buys,
 * so that cash can pay for another stock the same day. A sale of shares bought
 * that same day is applied after the buy, so the round trip does not leave them on the line.
 */
function applyFlowsForDay(
  flows: readonly IndexComparisonFlow[],
  holdings: Holdings,
  shadow: IndexShadow,
  indexPrice: number
): number {
  for (const flow of flows) {
    if (flow.type === 'SPLIT') {
      applySplit(holdings, flow);
    }
  }

  const deferredSells: IndexComparisonFlow[] = [];
  for (const flow of flows) {
    if (flow.type !== 'SELL') {
      continue;
    }

    const owned = sharesOwned(holdings, flow.ticker);
    if (owned <= INDEX_COMPARISON_SHARE_EPSILON) {
      deferredSells.push(flow);
      continue;
    }

    applySell(holdings, shadow, flow, indexPrice);
    const remainder = unsoldRemainder(flow, Math.min(owned, flow.shares));
    if (remainder) {
      deferredSells.push(remainder);
    }
  }

  let externalMoney = 0;
  for (const flow of flows) {
    if (flow.type === 'BUY') {
      externalMoney += applyBuy(holdings, shadow, flow, indexPrice);
    }
  }

  for (const flow of deferredSells) {
    applySell(holdings, shadow, flow, indexPrice);
  }

  return externalMoney;
}

function portfolioMarketValue(holdings: Holdings, lastCloses: Map<string, number>): number {
  let value = holdings.cash;
  for (const [ticker, shares] of holdings.sharesByTicker) {
    const close = lastCloses.get(ticker);
    if (close !== undefined && shares > INDEX_COMPARISON_SHARE_EPSILON) {
      value += shares * close;
    }
  }
  return value;
}

/**
 * Replays dated buys and sells onto two balances.
 * New money buys the index. A sale moves cash out of both. A later buy spends that cash
 * before it counts as new money, and the index only redeploys cash it actually raised.
 */
export function buildIndexComparisonPoints(
  flows: IndexComparisonFlow[],
  holdingCloses: Record<string, Record<string, number>>,
  indexCloses: Record<string, number>
): IndexComparisonSeries {
  const orderedFlows = [...flows].sort(flowSort);
  const firstPurchaseDate = orderedFlows.find((flow) => flow.type === 'BUY')?.date;
  if (!firstPurchaseDate) {
    return { points: [], invested: 0 };
  }

  const tradingDays = Object.keys(indexCloses)
    .filter((date) => date >= firstPurchaseDate && indexCloses[date] > 0)
    .sort();
  if (tradingDays.length === 0) {
    return { points: [], invested: 0 };
  }

  const holdings: Holdings = { sharesByTicker: new Map(), cash: 0 };
  const shadow: IndexShadow = { units: 0, cash: 0 };
  const lastCloses = new Map<string, number>();
  const closeSeries = Object.entries(holdingCloses).map(([ticker, closes]) => ({
    ticker,
    dates: Object.keys(closes).sort(),
    closes,
    cursor: 0,
  }));
  let nextFlowIndex = 0;
  let externalInvested = 0;
  const points: IndexComparisonPoint[] = [];

  for (const date of tradingDays) {
    const indexPrice = indexCloses[date];

    const dayFlows: IndexComparisonFlow[] = [];
    while (nextFlowIndex < orderedFlows.length && orderedFlows[nextFlowIndex].date <= date) {
      dayFlows.push(orderedFlows[nextFlowIndex]);
      nextFlowIndex += 1;
    }

    externalInvested += applyFlowsForDay(dayFlows, holdings, shadow, indexPrice);

    for (const series of closeSeries) {
      while (series.cursor < series.dates.length && series.dates[series.cursor] <= date) {
        const close = series.closes[series.dates[series.cursor]];
        series.cursor += 1;
        if (close > 0) {
          lastCloses.set(series.ticker, close);
        }
      }
    }

    points.push({
      time: date,
      portfolioValue: roundMoney(portfolioMarketValue(holdings, lastCloses)),
      indexValue: roundMoney(shadow.cash + shadow.units * indexPrice),
    });
  }

  return { points, invested: roundMoney(externalInvested) };
}
