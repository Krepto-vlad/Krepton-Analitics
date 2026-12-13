import { INDEX_COMPARISON_SHARE_EPSILON, SPLIT_OVERSHOOT_FRACTION } from '../constants.js';
import type { TransactionRow } from '../types/portfolio.types.js';
import { isDisplayCurrency } from '../utils/displayCurrency.js';
import { normalizeTickerSymbol } from '../utils/tickerValidation.js';
import { normalizeTradeDate } from '../utils/tradeFingerprint.js';

export interface LedgerSaleCandidate {
  id: string;
  date: string;
  type: 'BUY' | 'SELL' | 'SPLIT';
  ticker: string;
  shares: number;
}

/**
 * A sale is unmatched when earlier buys of that ticker do not cover its shares.
 * Same-day buys count first, so a purchase and a sale on one day still match.
 */
export function findUnmatchedSaleIds(flows: readonly LedgerSaleCandidate[]): Set<string> {
  const flowsByTicker = new Map<string, LedgerSaleCandidate[]>();

  for (const flow of flows) {
    const tickerFlows = flowsByTicker.get(flow.ticker) ?? [];
    tickerFlows.push(flow);
    flowsByTicker.set(flow.ticker, tickerFlows);
  }

  const unmatchedIds = new Set<string>();

  for (const tickerFlows of flowsByTicker.values()) {
    tickerFlows.sort(compareLedgerFlows);
    let sharesHeld = 0;

    for (const flow of tickerFlows) {
      if (flow.type === 'BUY') {
        sharesHeld += flow.shares;
        continue;
      }

      if (flow.type === 'SPLIT') {
        if (sharesHeld <= INDEX_COMPARISON_SHARE_EPSILON) {
          continue;
        }

        const nextShares = sharesHeld + flow.shares;
        if (
          nextShares < -INDEX_COMPARISON_SHARE_EPSILON &&
          Math.abs(nextShares) > sharesHeld * SPLIT_OVERSHOOT_FRACTION
        ) {
          continue;
        }

        sharesHeld = Math.max(0, nextShares);
        continue;
      }

      if (sharesHeld + INDEX_COMPARISON_SHARE_EPSILON < flow.shares) {
        unmatchedIds.add(flow.id);
      }

      sharesHeld = Math.max(0, sharesHeld - flow.shares);
    }
  }

  return unmatchedIds;
}

export function readSaleCandidate(row: TransactionRow): LedgerSaleCandidate | null {
  const date = normalizeTradeDate(row.transaction_date) ?? normalizeTradeDate(row.created_at);
  if (!date || !isDisplayCurrency(row.currency)) {
    return null;
  }

  const shares = Number(row.shares);
  const pricePerShare = Number(row.price_per_share);
  if (row.transaction_type === 'SPLIT') {
    if (
      !Number.isFinite(shares) ||
      shares === 0 ||
      !Number.isFinite(pricePerShare) ||
      pricePerShare < 0
    ) {
      return null;
    }
  } else if (
    !Number.isFinite(shares) ||
    shares <= 0 ||
    !Number.isFinite(pricePerShare) ||
    pricePerShare <= 0
  ) {
    return null;
  }

  return {
    id: row.id,
    date,
    type: row.transaction_type,
    ticker: normalizeTickerSymbol(row.ticker),
    shares,
  };
}

const LEDGER_FLOW_RANK = { BUY: 0, SPLIT: 1, SELL: 2 } as const;

function compareLedgerFlows(left: LedgerSaleCandidate, right: LedgerSaleCandidate): number {
  if (left.date !== right.date) {
    return left.date < right.date ? -1 : 1;
  }

  if (left.type !== right.type) {
    return LEDGER_FLOW_RANK[left.type] - LEDGER_FLOW_RANK[right.type];
  }

  if (left.id === right.id) {
    return 0;
  }

  return left.id < right.id ? -1 : 1;
}
