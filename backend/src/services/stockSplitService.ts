import YahooFinance from 'yahoo-finance2';
import {
  HISTORICAL_DATA_INTERVALS,
  ISO_CALENDAR_DATE_LENGTH,
  SPLIT_CONTEXT_CACHE_TTL_MS,
  SPLIT_LOOKBACK_START_DATE,
  YAHOO_CHART_SPLIT_EVENTS,
} from '../constants.js';
import { logger } from '../utils/logger.js';
import type { StockSplitEvent } from './splitBasis.js';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

export interface SplitMarketContext {
  splits: StockSplitEvent[];
  closes: Map<string, number>;
}

interface YahooChartSplit {
  date?: Date;
  numerator?: number;
  denominator?: number;
  splitRatio?: string;
}

interface YahooChartQuote {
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

function splitFromChartRow(row: YahooChartSplit): StockSplitEvent | null {
  if (
    row.date &&
    typeof row.numerator === 'number' &&
    typeof row.denominator === 'number' &&
    row.numerator > 0 &&
    row.denominator > 0
  ) {
    const date = calendarDate(row.date);
    return date ? { date, numerator: row.numerator, denominator: row.denominator } : null;
  }

  if (!row.date || !row.splitRatio) {
    return null;
  }

  return parseSplitRatio(row.splitRatio, row.date);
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
    const chart = await yahooFinance.chart(key, {
      period1: fromDate,
      interval: HISTORICAL_DATA_INTERVALS.ONE_DAY,
      events: YAHOO_CHART_SPLIT_EVENTS,
    });
    const splitRows = chart.events?.splits ?? [];
    const splits = splitRows.flatMap((row) => {
      const split = splitFromChartRow(row);
      return split ? [split] : [];
    });

    const closes = new Map<string, number>();
    if (splits.length > 0) {
      for (const row of chart.quotes as YahooChartQuote[]) {
        const date = calendarDate(row.date);
        if (!date || row.close == null || row.close <= 0) {
          continue;
        }

        closes.set(date, row.close);
      }
    }

    const context = { splits, closes };
    cache.set(key, { context, expiresAt: Date.now() + SPLIT_CONTEXT_CACHE_TTL_MS });
    return context;
  } catch (error) {
    logger.warn({ err: error, ticker: key }, 'Stock split history unavailable');
    return { splits: [], closes: new Map() };
  }
}
