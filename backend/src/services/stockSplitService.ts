import YahooFinance from 'yahoo-finance2';
import {
  ISO_CALENDAR_DATE_LENGTH,
  SPLIT_CONTEXT_CACHE_TTL_MS,
  SPLIT_LOOKBACK_START_DATE,
} from '../constants.js';
import { logger } from '../utils/logger.js';
import type { StockSplitEvent } from './splitBasis.js';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

export interface SplitMarketContext {
  splits: StockSplitEvent[];
  closes: Map<string, number>;
}

interface YahooSplitRow {
  date?: Date;
  stockSplits?: string;
}

interface YahooHistoryRow {
  date?: Date;
  close?: number | null;
}

const cache = new Map<string, { expiresAt: number; context: SplitMarketContext }>();

export function parseSplitRatio(ratio: string, date: Date): StockSplitEvent | null {
  const match = ratio.trim().match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (!match) {
    return null;
  }

  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (numerator <= 0 || denominator <= 0) {
    return null;
  }

  return {
    date: date.toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH),
    numerator,
    denominator,
  };
}

function calendarDate(value: Date | undefined): string | null {
  if (!value || Number.isNaN(value.getTime())) {
    return null;
  }

  return value.toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH);
}

export async function getSplitContext(
  ticker: string,
  fromDate: string = SPLIT_LOOKBACK_START_DATE
): Promise<SplitMarketContext> {
  const key = ticker.toUpperCase();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.context;
  }

  try {
    const splitRows = await yahooFinance.historical(ticker.toUpperCase(), {
      period1: fromDate,
      events: 'split',
      interval: '1d',
    });
    const splits = (splitRows as YahooSplitRow[]).flatMap((row) => {
      const date = calendarDate(row.date);
      if (!date || !row.stockSplits) {
        return [];
      }

      const split = parseSplitRatio(row.stockSplits, row.date as Date);
      return split ? [split] : [];
    });

    if (splits.length === 0) {
      const context = { splits, closes: new Map<string, number>() };
      cache.set(key, { context, expiresAt: Date.now() + SPLIT_CONTEXT_CACHE_TTL_MS });
      return context;
    }

    const historyRows = await yahooFinance.historical(ticker.toUpperCase(), {
      period1: fromDate,
      interval: '1d',
    });
    const closes = new Map<string, number>();
    for (const row of historyRows as YahooHistoryRow[]) {
      const date = calendarDate(row.date);
      if (!date || row.close == null || row.close <= 0) {
        continue;
      }

      closes.set(date, row.close);
    }

    const context = { splits, closes };
    cache.set(key, { context, expiresAt: Date.now() + SPLIT_CONTEXT_CACHE_TTL_MS });
    return context;
  } catch (error) {
    logger.warn({ err: error, ticker: key }, 'Stock split history unavailable');
    return { splits: [], closes: new Map() };
  }
}
