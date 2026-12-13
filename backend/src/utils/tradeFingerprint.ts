import { ISO_CALENDAR_DATE_LENGTH, type TransactionType } from '../constants.js';

const ISO_CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface TradeFingerprintInput {
  ticker: string;
  transactionDate: string;
  transactionType: TransactionType;
  shares: number;
  pricePerShare: number;
}

/**
 * Collapses Date objects, bare calendar dates, and timestamps to `YYYY-MM-DD`
 * so a stored row and a re-imported row share one fingerprint.
 */
export function normalizeTradeDate(value: string | Date | null | undefined): string | null {
  if (value == null || value === '') {
    return null;
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }
    return value.toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH);
  }

  if (ISO_CALENDAR_DATE_PATTERN.test(value)) {
    return value;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH);
}

export function buildTradeFingerprint(trade: TradeFingerprintInput): string {
  return [
    trade.ticker.toUpperCase(),
    trade.transactionDate,
    trade.transactionType,
    trade.shares.toFixed(8),
    trade.pricePerShare.toFixed(8),
  ].join('|');
}
