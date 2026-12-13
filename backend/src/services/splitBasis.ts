import {
  MILLISECONDS_PER_DAY,
  SPLIT_CLOSE_MATCH_GAP_DAYS,
  SPLIT_EVENT_MATCH_WINDOW_DAYS,
  SPLIT_PRICE_BASIS_GAP,
  SPLIT_PRICE_BASIS_TOLERANCE,
  SPLIT_SHARE_EPSILON,
} from '../constants.js';
import {
  replayPositionLedger,
  sharesHeldBefore,
  type PositionLedgerEvent,
} from './positionLedgerMath.js';

export interface StockSplitEvent {
  date: string;
  numerator: number;
  denominator: number;
}

export interface PlannedSplitInsert {
  date: string;
  shares: number;
}

export type TradeSplitBasis = 'pre-split' | 'post-split' | 'unknown';

export interface SplitPlan {
  /** Live Yahoo prices and this lot are on the same share basis. */
  onCurrentBasis: boolean;
  /** Split rows to leave out of the replay. The trades are already on the new basis. */
  skipSplitDates: string[];
  /** Yahoo splits the ledger does not have yet. */
  insert: PlannedSplitInsert[];
  /** Equity history should mark today's shares with split-adjusted closes. */
  adjustEquityCloses: boolean;
  /** Index comparison should use adjusted closes because the replay never changes the share count. */
  adjustComparisonCloses: boolean;
}

const EMPTY_PLAN: SplitPlan = {
  onCurrentBasis: true,
  skipSplitDates: [],
  insert: [],
  adjustEquityCloses: false,
  adjustComparisonCloses: false,
};

export function shareMultiplier(split: StockSplitEvent): number {
  if (split.denominator === 0) {
    return Number.NaN;
  }

  return split.numerator / split.denominator;
}

/** Multiplier that puts a raw close onto today's split-adjusted price. */
export function priceFactorToCurrentBasis(
  date: string,
  splits: readonly StockSplitEvent[]
): number {
  let factor = 1;

  for (const split of splits) {
    const multiplier = shareMultiplier(split);
    if (split.date > date && multiplier > 0) {
      factor /= multiplier;
    }
  }

  return factor;
}

export function adjustClosesToCurrentBasis(
  closes: Record<string, number>,
  splits: readonly StockSplitEvent[]
): Record<string, number> {
  const adjusted: Record<string, number> = {};

  for (const [date, close] of Object.entries(closes)) {
    adjusted[date] = close * priceFactorToCurrentBasis(date, splits);
  }

  return adjusted;
}

export function datesWithinWindow(left: string, right: string, windowDays: number): boolean {
  const leftMs = Date.parse(`${left}T00:00:00.000Z`);
  const rightMs = Date.parse(`${right}T00:00:00.000Z`);
  if (Number.isNaN(leftMs) || Number.isNaN(rightMs)) {
    return false;
  }

  return Math.abs(leftMs - rightMs) <= windowDays * MILLISECONDS_PER_DAY;
}

function relativeDistance(left: number, right: number): number {
  const scale = Math.max(Math.abs(left), Math.abs(right), SPLIT_SHARE_EPSILON);
  return Math.abs(left - right) / scale;
}

export function classifyTradeSplitBasis(
  tradePrice: number,
  rawClose: number,
  priceFactor: number
): TradeSplitBasis {
  if (!Number.isFinite(tradePrice) || !Number.isFinite(rawClose) || rawClose <= 0) {
    return 'unknown';
  }

  if (!Number.isFinite(priceFactor) || priceFactor <= 0) {
    return 'unknown';
  }

  const adjustedClose = rawClose * priceFactor;
  const distanceToRaw = relativeDistance(tradePrice, rawClose);
  const distanceToAdjusted = relativeDistance(tradePrice, adjustedClose);

  if (
    distanceToRaw <= SPLIT_PRICE_BASIS_TOLERANCE &&
    distanceToAdjusted > distanceToRaw + SPLIT_PRICE_BASIS_GAP
  ) {
    return 'pre-split';
  }

  if (
    distanceToAdjusted <= SPLIT_PRICE_BASIS_TOLERANCE &&
    distanceToRaw > distanceToAdjusted + SPLIT_PRICE_BASIS_GAP
  ) {
    return 'post-split';
  }

  return 'unknown';
}

export function nearestCloseOnOrBefore(
  date: string,
  closes: ReadonlyMap<string, number>
): number | null {
  let bestDate = '';
  let bestClose: number | null = null;

  for (const [closeDate, close] of closes) {
    if (closeDate > date || close <= 0) {
      continue;
    }

    if (closeDate > bestDate) {
      bestDate = closeDate;
      bestClose = close;
    }
  }

  if (!bestDate || bestClose === null) {
    return null;
  }

  const gapDays =
    (Date.parse(`${date}T00:00:00.000Z`) - Date.parse(`${bestDate}T00:00:00.000Z`)) /
    MILLISECONDS_PER_DAY;
  if (gapDays > SPLIT_CLOSE_MATCH_GAP_DAYS) {
    return null;
  }

  return bestClose;
}

function splitDelta(sharesHeld: number, split: StockSplitEvent): number | null {
  const multiplier = shareMultiplier(split);
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return null;
  }

  const delta = sharesHeld * (multiplier - 1);
  if (Math.abs(delta) <= SPLIT_SHARE_EPSILON) {
    return null;
  }

  return delta;
}

function ledgerHasSplitNear(events: readonly PositionLedgerEvent[], date: string): boolean {
  return events.some(
    (event) =>
      event.type === 'SPLIT' && datesWithinWindow(event.date, date, SPLIT_EVENT_MATCH_WINDOW_DAYS)
  );
}

/**
 * Decides whether Yahoo's split has to be written into the ledger.
 * A purchase whose price already matches the split-adjusted close is left as stored.
 */
export function planSplitAdjustments(
  events: readonly PositionLedgerEvent[],
  splits: readonly StockSplitEvent[],
  closes: ReadonlyMap<string, number>
): SplitPlan {
  const firstBuy = [...events].filter((event) => event.type === 'BUY').sort(compareDates)[0];
  if (!firstBuy || splits.length === 0) {
    return EMPTY_PLAN;
  }

  const splitsAfterBuy = splits
    .filter((split) => split.date > firstBuy.date && shareMultiplier(split) > 0)
    .sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0));
  if (splitsAfterBuy.length === 0) {
    return EMPTY_PLAN;
  }

  const rawClose = nearestCloseOnOrBefore(firstBuy.date, closes);
  const priceFactor = priceFactorToCurrentBasis(firstBuy.date, splits);
  const basis =
    rawClose === null
      ? 'unknown'
      : classifyTradeSplitBasis(firstBuy.pricePerShare, rawClose, priceFactor);

  const missing = splitsAfterBuy.filter((split) => !ledgerHasSplitNear(events, split.date));
  const existingSplitDates = events
    .filter((event) => event.type === 'SPLIT')
    .map((event) => event.date);

  if (basis === 'post-split') {
    return {
      onCurrentBasis: true,
      skipSplitDates: existingSplitDates,
      insert: [],
      adjustEquityCloses: true,
      adjustComparisonCloses: true,
    };
  }

  if (basis === 'pre-split') {
    const working = [...events];
    const insert: PlannedSplitInsert[] = [];

    for (const split of missing) {
      const held = sharesHeldBefore(working, split.date);
      if (held <= SPLIT_SHARE_EPSILON) {
        continue;
      }

      const delta = splitDelta(held, split);
      if (delta === null) {
        continue;
      }

      working.push({ date: split.date, type: 'SPLIT', shares: delta, pricePerShare: 0 });
      insert.push({ date: split.date, shares: delta });
    }

    const appliesShareChange = insert.length > 0 || events.some((event) => event.type === 'SPLIT');

    return {
      onCurrentBasis: true,
      skipSplitDates: [],
      insert,
      adjustEquityCloses: appliesShareChange,
      adjustComparisonCloses: false,
    };
  }

  const appliesBrokerSplit =
    existingSplitDates.length > 0 && missing.length < splitsAfterBuy.length;
  return {
    onCurrentBasis: false,
    skipSplitDates: [],
    insert: [],
    adjustEquityCloses: appliesBrokerSplit,
    adjustComparisonCloses: false,
  };
}

function compareDates(left: PositionLedgerEvent, right: PositionLedgerEvent): number {
  return left.date < right.date ? -1 : left.date > right.date ? 1 : 0;
}

/** Confirms a replay that skips post-split rows still describes an open lot. Used by tests. */
export function replayPlannedLedger(
  events: readonly PositionLedgerEvent[],
  plan: SplitPlan
): ReturnType<typeof replayPositionLedger> {
  const withInserts: PositionLedgerEvent[] = [
    ...events,
    ...plan.insert.map((split) => ({
      date: split.date,
      type: 'SPLIT' as const,
      shares: split.shares,
      pricePerShare: 0,
    })),
  ];

  return replayPositionLedger(withInserts, plan.skipSplitDates);
}
