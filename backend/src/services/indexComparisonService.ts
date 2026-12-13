import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';
import { computePortfolioOwnerToken } from '../utils/portfolioOwnerToken.js';
import { normalizeTickerSymbol } from '../utils/tickerValidation.js';
import {
  getTodayIsoDate,
  isDisplayCurrency,
  parseDisplayCurrency,
} from '../utils/displayCurrency.js';
import {
  INDEX_COMPARISON_PERCENT_FRACTION_DIGITS,
  INDEX_COMPARISON_UNAVAILABLE_MESSAGE,
  INDEX_COMPARISON_UNSUPPORTED_INDEX_MESSAGE,
  INDEX_COMPARISON_ZERO_VALUE,
  ISO_CALENDAR_DATE_LENGTH,
  MARKET_INDEX_BENCHMARK_TICKERS,
  MILLISECONDS_PER_DAY,
  STOCK_HISTORY_FETCH_BUFFER_DAYS,
  STOCK_HISTORY_RANGE_BEYOND_STEPS,
  STOCK_HISTORY_RANGE_STEPS,
} from '../constants.js';
import {
  findOrCreatePortfolioAccount,
  getAllTransactionsForDedup,
} from '../repositories/portfolioRepository.js';
import type { DisplayCurrency } from '../types/fx.types.js';
import type { IndexComparisonResponse, TransactionRow } from '../types/portfolio.types.js';
import { convertAmountForDisplay, roundMoney } from './currencyConversionService.js';
import { getFxRateFromLookup, preloadFxRates } from './fxRateService.js';
import { findEquityTickers } from './portfolioAnalysisScope.js';
import { getStockHistory } from './stockService.js';
import { buildIndexComparisonPoints, type IndexComparisonFlow } from './indexComparisonMath.js';
import { readSaleCandidate } from './unmatchedSales.js';
import { adjustTickerCloses, reconcilePortfolioSplits } from './splitReconciliationService.js';

const HISTORY_INTERVAL = '1d';
const BENCHMARK_TICKERS = new Set<string>(MARKET_INDEX_BENCHMARK_TICKERS);

interface DatedLedgerFlow {
  id: string;
  date: string;
  type: 'BUY' | 'SELL' | 'SPLIT';
  ticker: string;
  shares: number;
  amount: number;
  currency: DisplayCurrency;
}

function historyRangeForFirstPurchase(firstPurchaseDate: string): string {
  const spanDays = Math.ceil(
    (Date.now() - new Date(`${firstPurchaseDate}T00:00:00.000Z`).getTime()) / MILLISECONDS_PER_DAY
  );
  const paddedDays = Math.max(spanDays, 0) + STOCK_HISTORY_FETCH_BUFFER_DAYS;

  for (const step of STOCK_HISTORY_RANGE_STEPS) {
    if (paddedDays <= step.maxDays) {
      return step.range;
    }
  }

  return STOCK_HISTORY_RANGE_BEYOND_STEPS;
}

function candleDate(timeSeconds: number): string {
  return new Date(timeSeconds * 1000).toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH);
}

function closesByDate(candles: Array<{ time: number; close: number }>): Record<string, number> {
  const closes: Record<string, number> = {};
  for (const candle of candles) {
    if (candle.close > 0) {
      closes[candleDate(candle.time)] = candle.close;
    }
  }
  return closes;
}

function readLedgerFlow(row: TransactionRow): DatedLedgerFlow | null {
  const candidate = readSaleCandidate(row);
  if (!candidate || !isDisplayCurrency(row.currency)) {
    return null;
  }

  const pricePerShare = Number(row.price_per_share);
  return {
    ...candidate,
    amount: candidate.type === 'SPLIT' ? 0 : candidate.shares * pricePerShare,
    currency: row.currency,
  };
}

function currencyByTicker(flows: DatedLedgerFlow[]): Map<string, DisplayCurrency> {
  const currencies = new Map<string, DisplayCurrency>();
  const ordered = [...flows].sort((left, right) =>
    left.date < right.date ? -1 : left.date > right.date ? 1 : 0
  );

  for (const flow of ordered) {
    if (flow.type === 'BUY' && !currencies.has(flow.ticker)) {
      currencies.set(flow.ticker, flow.currency);
    }
  }

  for (const flow of ordered) {
    if (!currencies.has(flow.ticker)) {
      currencies.set(flow.ticker, flow.currency);
    }
  }

  return currencies;
}

async function convertCloseMap(
  closes: Record<string, number>,
  sourceCurrency: DisplayCurrency,
  displayCurrency: DisplayCurrency,
  lookup: Map<string, number>
): Promise<Record<string, number>> {
  if (sourceCurrency === displayCurrency) {
    return closes;
  }

  const converted: Record<string, number> = {};
  for (const [date, close] of Object.entries(closes)) {
    const rate = await getFxRateFromLookup(lookup, sourceCurrency, displayCurrency, date);
    converted[date] = close * rate;
  }
  return converted;
}

function emptyComparison(
  indexTicker: string,
  displayCurrency: DisplayCurrency,
  firstPurchaseDate: string | null
): IndexComparisonResponse {
  return {
    indexTicker,
    displayCurrency,
    firstPurchaseDate,
    points: [],
    portfolioValue: null,
    indexValue: null,
    invested: null,
    difference: null,
    differencePercent: null,
  };
}

function differencePercent(portfolioValue: number, indexValue: number): number | null {
  if (Math.abs(indexValue) < INDEX_COMPARISON_ZERO_VALUE) {
    return null;
  }

  const percent = ((portfolioValue - indexValue) / Math.abs(indexValue)) * 100;
  const scale = 10 ** INDEX_COMPARISON_PERCENT_FRACTION_DIGITS;
  return Math.round(percent * scale) / scale;
}

export async function getIndexComparison(
  userId: string,
  rawIndexTicker: string,
  rawDisplayCurrency?: unknown
): Promise<IndexComparisonResponse> {
  const indexTicker = normalizeTickerSymbol(rawIndexTicker);
  if (!BENCHMARK_TICKERS.has(indexTicker)) {
    throw new AppError(400, INDEX_COMPARISON_UNSUPPORTED_INDEX_MESSAGE);
  }

  const displayCurrency = parseDisplayCurrency(rawDisplayCurrency);

  try {
    const portfolioId = await findOrCreatePortfolioAccount(computePortfolioOwnerToken(userId));
    const splitBasis = await reconcilePortfolioSplits(portfolioId);
    const rows = await getAllTransactionsForDedup(portfolioId);
    const parsedFlows = rows
      .map(readLedgerFlow)
      .filter((flow): flow is DatedLedgerFlow => flow !== null);
    if (!parsedFlows.some((flow) => flow.type === 'BUY')) {
      return emptyComparison(indexTicker, displayCurrency, null);
    }

    const equityTickers = await findEquityTickers(parsedFlows.map((flow) => flow.ticker));
    const ledgerFlows = parsedFlows.filter((flow) => equityTickers.has(flow.ticker));
    const firstPurchaseDate =
      ledgerFlows
        .filter((flow) => flow.type === 'BUY')
        .map((flow) => flow.date)
        .sort()[0] ?? null;

    if (!firstPurchaseDate) {
      return emptyComparison(indexTicker, displayCurrency, null);
    }

    const period = historyRangeForFirstPurchase(firstPurchaseDate);
    const today = getTodayIsoDate();
    const holdingTickers = [...new Set(ledgerFlows.map((flow) => flow.ticker))];

    const indexHistory = await getStockHistory(indexTicker, period, HISTORY_INTERVAL);
    const holdingResults = await Promise.allSettled(
      holdingTickers.map((ticker) => getStockHistory(ticker, period, HISTORY_INTERVAL))
    );

    const indexCloses = closesByDate(indexHistory.candles);
    for (const date of Object.keys(indexCloses)) {
      if (date > today) {
        delete indexCloses[date];
      }
    }

    const nativeCloses: Record<string, Record<string, number>> = {};
    holdingResults.forEach((result, index) => {
      const ticker = holdingTickers[index];
      if (result.status === 'fulfilled') {
        const closes = closesByDate(result.value.candles);
        for (const date of Object.keys(closes)) {
          if (date > today) {
            delete closes[date];
          }
        }
        nativeCloses[ticker] = closes;
        return;
      }

      logger.warn({ ticker, err: result.reason }, 'Index comparison holding history failed');
      nativeCloses[ticker] = {};
    });

    const tickerCurrencies = currencyByTicker(ledgerFlows);
    const datesByCurrency = new Map<DisplayCurrency, Set<string>>();
    const rememberDate = (currency: DisplayCurrency, date: string): void => {
      const dates = datesByCurrency.get(currency) ?? new Set<string>();
      dates.add(date);
      datesByCurrency.set(currency, dates);
    };

    for (const flow of ledgerFlows) {
      rememberDate(flow.currency, flow.date);
    }
    for (const [ticker, closes] of Object.entries(nativeCloses)) {
      const currency = tickerCurrencies.get(ticker);
      if (!currency) {
        continue;
      }
      for (const date of Object.keys(closes)) {
        rememberDate(currency, date);
      }
    }

    const fxLookup = new Map<string, number>();
    await Promise.all(
      [...datesByCurrency.entries()]
        .filter(([currency]) => currency !== displayCurrency)
        .map(([currency, dates]) => preloadFxRates(fxLookup, currency, displayCurrency, [...dates]))
    );

    const displayFlows: IndexComparisonFlow[] = [];
    for (const flow of ledgerFlows) {
      const converted = await convertAmountForDisplay(
        flow.amount,
        flow.currency,
        flow.date,
        displayCurrency,
        fxLookup
      );
      displayFlows.push({
        date: flow.date,
        type: flow.type,
        ticker: flow.ticker,
        shares: flow.shares,
        amount: converted.displayAmount,
      });
    }

    const holdingCloses: Record<string, Record<string, number>> = {};
    for (const [ticker, closes] of Object.entries(nativeCloses)) {
      const pricedCloses = splitBasis.comparisonAdjustedTickers.has(ticker)
        ? await adjustTickerCloses(ticker, closes)
        : closes;
      const currency = tickerCurrencies.get(ticker);
      holdingCloses[ticker] = currency
        ? await convertCloseMap(pricedCloses, currency, displayCurrency, fxLookup)
        : {};
    }

    const series = buildIndexComparisonPoints(displayFlows, holdingCloses, indexCloses);
    const latest = series.points.at(-1);
    if (!latest) {
      return emptyComparison(indexTicker, displayCurrency, firstPurchaseDate);
    }

    const portfolioValue = latest.portfolioValue;
    const indexValue = latest.indexValue;
    const difference = roundMoney(portfolioValue - indexValue);

    logger.info(
      { indexTicker, pointCount: series.points.length, firstPurchaseDate },
      'Built index comparison'
    );

    return {
      indexTicker,
      displayCurrency,
      firstPurchaseDate,
      points: series.points,
      portfolioValue,
      indexValue,
      invested: series.invested,
      difference,
      differencePercent: differencePercent(portfolioValue, indexValue),
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    logger.error({ err: error, indexTicker }, 'Failed to build index comparison');
    throw new AppError(502, INDEX_COMPARISON_UNAVAILABLE_MESSAGE);
  }
}
