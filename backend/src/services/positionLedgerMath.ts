import {
  SPLIT_OVERSHOOT_FRACTION,
  SPLIT_SHARE_EPSILON,
  type TransactionType,
} from '../constants.js';

export interface PositionLedgerEvent {
  date: string;
  type: TransactionType;
  /** Buy and sell quantities are positive. A split is the signed change in shares. */
  shares: number;
  pricePerShare: number;
}

export interface OpenPositionState {
  shares: number;
  avgBuyPrice: number;
  entryDate: string | null;
}

const TYPE_RANK: Record<TransactionType, number> = {
  BUY: 0,
  SPLIT: 1,
  SELL: 2,
};

function compareEvents(left: PositionLedgerEvent, right: PositionLedgerEvent): number {
  if (left.date !== right.date) {
    return left.date < right.date ? -1 : 1;
  }

  return TYPE_RANK[left.type] - TYPE_RANK[right.type];
}

/**
 * A reverse-split row from a statement that already uses the new share count
 * would subtract far more shares than the lot holds. Leave that lot alone.
 */
function splitWouldOvershoot(sharesHeld: number, nextShares: number): boolean {
  return (
    nextShares < -SPLIT_SHARE_EPSILON &&
    Math.abs(nextShares) > sharesHeld * SPLIT_OVERSHOOT_FRACTION
  );
}

/**
 * Replays buys, sells, and splits into one open lot.
 * A split keeps the cash already paid and spreads it over the new share count.
 * Returns null when the lot is closed.
 */
export function replayPositionLedger(
  events: readonly PositionLedgerEvent[],
  skipSplitDates: readonly string[] = []
): OpenPositionState | null {
  const skippedDates = new Set(skipSplitDates);
  const ordered = events
    .filter((event) => event.type !== 'SPLIT' || !skippedDates.has(event.date))
    .sort(compareEvents);

  let shares = 0;
  let avgBuyPrice = 0;
  let entryDate: string | null = null;

  for (const event of ordered) {
    if (event.type === 'BUY') {
      if (shares <= SPLIT_SHARE_EPSILON) {
        shares = event.shares;
        avgBuyPrice = event.pricePerShare;
        entryDate = event.date;
      } else {
        avgBuyPrice =
          (shares * avgBuyPrice + event.shares * event.pricePerShare) / (shares + event.shares);
        shares += event.shares;
        if (!entryDate || event.date < entryDate) {
          entryDate = event.date;
        }
      }
      continue;
    }

    if (event.type === 'SELL') {
      shares -= event.shares;
      if (shares <= SPLIT_SHARE_EPSILON) {
        shares = 0;
        avgBuyPrice = 0;
        entryDate = null;
      }
      continue;
    }

    if (shares <= SPLIT_SHARE_EPSILON) {
      continue;
    }

    const nextShares = shares + event.shares;
    if (splitWouldOvershoot(shares, nextShares)) {
      continue;
    }

    if (nextShares <= SPLIT_SHARE_EPSILON) {
      shares = 0;
      avgBuyPrice = 0;
      entryDate = null;
      continue;
    }

    const totalCost = shares * avgBuyPrice;
    shares = nextShares;
    avgBuyPrice = totalCost / shares;
  }

  if (shares <= SPLIT_SHARE_EPSILON || avgBuyPrice <= 0) {
    return null;
  }

  return { shares, avgBuyPrice, entryDate };
}

/** Shares held at the start of `date`, before that day's buys, splits, and sells. */
export function sharesHeldBefore(events: readonly PositionLedgerEvent[], date: string): number {
  const prior = events.filter((event) => event.date < date);
  return replayPositionLedger(prior)?.shares ?? 0;
}
