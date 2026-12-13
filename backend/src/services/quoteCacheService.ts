import YahooFinance from 'yahoo-finance2';
import type { StockQuote } from '../types/stock.types.js';
import {
  YAHOO_QUOTE_CACHE_TTL_MS,
  YAHOO_QUOTE_BATCH_MAX_SIZE,
  YAHOO_EXTERNAL_CALLS_BUDGET_PER_MINUTE,
  YAHOO_QUOTE_MIN_FETCH_GAP_MS,
  FMP_STOCK_LOGO_URL_TEMPLATE,
} from '../constants.js';
import { buildEmptyStockQuote } from '../utils/stockQuoteDefaults.js';
import { logger } from '../utils/logger.js';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

interface CacheEntry {
  quote: StockQuote;
  expiresAt: number;
}

interface YahooFinanceQuoteRow {
  symbol?: string;
  longName?: string;
  shortName?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketVolume?: number;
  marketCap?: number;
  currency?: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  regularMarketPreviousClose?: number;
  companyLogoUrl?: string;
  logoUrl?: string;
  marketState?: string;
  fullExchangeName?: string;
  exchange?: string;
  quoteType?: string;
  preMarketPrice?: number;
  preMarketChange?: number;
  preMarketChangePercent?: number;
  postMarketPrice?: number;
  postMarketChange?: number;
  postMarketChangePercent?: number;
}

const YAHOO_QUOTE_FIELDS = [
  'symbol',
  'longName',
  'shortName',
  'regularMarketPrice',
  'regularMarketChange',
  'regularMarketChangePercent',
  'regularMarketVolume',
  'marketCap',
  'currency',
  'fiftyTwoWeekHigh',
  'fiftyTwoWeekLow',
  'regularMarketPreviousClose',
  'companyLogoUrl',
  'logoUrl',
  'marketState',
  'fullExchangeName',
  'exchange',
  'quoteType',
  'preMarketPrice',
  'preMarketChange',
  'preMarketChangePercent',
  'postMarketPrice',
  'postMarketChange',
  'postMarketChangePercent',
] as const;

function toNullableFiniteNumber(value: number | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function buildFmpStockLogoUrl(ticker: string): string {
  return FMP_STOCK_LOGO_URL_TEMPLATE.replace('{ticker}', encodeURIComponent(ticker));
}

function canUseFmpStockLogoFallback(ticker: string): boolean {
  // Futures like GC=F are not covered by the FMP equity logo CDN.
  return !ticker.includes('=');
}

function resolveLogoUrl(row: YahooFinanceQuoteRow, ticker: string): string | null {
  const rawLogoUrl = row.companyLogoUrl ?? row.logoUrl;
  if (typeof rawLogoUrl === 'string') {
    const trimmedLogoUrl = rawLogoUrl.trim();
    if (trimmedLogoUrl.length > 0) {
      return trimmedLogoUrl;
    }
  }

  if (canUseFmpStockLogoFallback(ticker)) {
    return buildFmpStockLogoUrl(ticker);
  }

  return null;
}

const quoteCache = new Map<string, CacheEntry>();
const yahooCallTimestamps: number[] = [];
const pendingRefreshTickers = new Set<string>();
let lastYahooFetchAt = 0;
let activeYahooFetch: Promise<void> | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapYahooRowToStockQuote(row: YahooFinanceQuoteRow, fallbackTicker: string): StockQuote {
  const ticker = row.symbol ?? fallbackTicker;
  const currentPrice = row.regularMarketPrice ?? 0;
  const previousClose = row.regularMarketPreviousClose ?? 0;

  const change = previousClose > 0 ? currentPrice - previousClose : (row.regularMarketChange ?? 0);
  const changePercent =
    previousClose > 0
      ? ((currentPrice - previousClose) / previousClose) * 100
      : (row.regularMarketChangePercent ?? 0);

  return {
    ticker,
    name: row.longName ?? row.shortName ?? ticker,
    price: currentPrice,
    change,
    changePercent,
    volume: row.regularMarketVolume ?? 0,
    marketCap: row.marketCap ?? null,
    currency: row.currency ?? 'USD',
    fiftyTwoWeekHigh: row.fiftyTwoWeekHigh ?? null,
    fiftyTwoWeekLow: row.fiftyTwoWeekLow ?? null,
    logoUrl: resolveLogoUrl(row, ticker),
    marketState: row.marketState?.trim() || null,
    exchange: row.fullExchangeName?.trim() || row.exchange?.trim() || null,
    quoteType: row.quoteType?.trim() || null,
    preMarketPrice: toNullableFiniteNumber(row.preMarketPrice),
    preMarketChange: toNullableFiniteNumber(row.preMarketChange),
    preMarketChangePercent: toNullableFiniteNumber(row.preMarketChangePercent),
    postMarketPrice: toNullableFiniteNumber(row.postMarketPrice),
    postMarketChange: toNullableFiniteNumber(row.postMarketChange),
    postMarketChangePercent: toNullableFiniteNumber(row.postMarketChangePercent),
  };
}

function pruneCallBudget(): void {
  const oneMinuteAgo = Date.now() - 60_000;
  while (yahooCallTimestamps.length > 0 && yahooCallTimestamps[0] < oneMinuteAgo) {
    yahooCallTimestamps.shift();
  }
}

function hasYahooBudget(): boolean {
  pruneCallBudget();
  return yahooCallTimestamps.length < YAHOO_EXTERNAL_CALLS_BUDGET_PER_MINUTE;
}

function recordYahooCall(): void {
  yahooCallTimestamps.push(Date.now());
}

function getMinGapWaitMs(): number {
  return Math.max(0, YAHOO_QUOTE_MIN_FETCH_GAP_MS - (Date.now() - lastYahooFetchAt));
}

function getCachedQuoteEvenIfExpired(ticker: string): StockQuote | null {
  return quoteCache.get(ticker)?.quote ?? null;
}

function setCachedQuote(ticker: string, quote: StockQuote, now: number): void {
  quoteCache.set(ticker, {
    quote,
    expiresAt: now + YAHOO_QUOTE_CACHE_TTL_MS,
  });
}

/**
 * Caches a miss (or keeps a still-usable positive stale quote) so repeated
 * lookups for invalid/unknown tickers do not re-hit Yahoo every request.
 */
function cacheQuoteMissOrStale(ticker: string, now: number): void {
  const staleQuote = getCachedQuoteEvenIfExpired(ticker);
  if (staleQuote && staleQuote.price > 0) {
    setCachedQuote(ticker, staleQuote, now);
    return;
  }

  setCachedQuote(ticker, buildEmptyStockQuote(ticker), now);
}

function chunkTickers(tickers: string[]): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < tickers.length; index += YAHOO_QUOTE_BATCH_MAX_SIZE) {
    chunks.push(tickers.slice(index, index + YAHOO_QUOTE_BATCH_MAX_SIZE));
  }
  return chunks;
}

async function fetchTickersFromYahoo(tickers: string[]): Promise<void> {
  if (tickers.length === 0) return;

  const chunks = chunkTickers(tickers);
  const now = Date.now();

  for (const chunk of chunks) {
    try {
      // Futures (e.g. GC=F) fail yahoo-finance2 schema validation; without
      // validateResult:false the entire batch is thrown away and logos are lost.
      const rows = (await yahooFinance.quote(
        chunk,
        { fields: [...YAHOO_QUOTE_FIELDS] },
        { validateResult: false }
      )) as YahooFinanceQuoteRow | YahooFinanceQuoteRow[];
      const normalizedRows = Array.isArray(rows) ? rows : [rows];
      const rowByTicker = new Map<string, YahooFinanceQuoteRow>();

      for (const row of normalizedRows) {
        if (row.symbol) {
          rowByTicker.set(row.symbol.toUpperCase(), row);
        }
      }

      for (const ticker of chunk) {
        const row = rowByTicker.get(ticker);
        if (!row) {
          cacheQuoteMissOrStale(ticker, now);
          continue;
        }

        const quote = mapYahooRowToStockQuote(row, ticker);
        if (quote.price <= 0) {
          const emptyQuote = buildEmptyStockQuote(ticker);
          setCachedQuote(ticker, { ...emptyQuote, quoteType: quote.quoteType }, now);
          continue;
        }

        setCachedQuote(ticker, quote, now);
      }

      recordYahooCall();
    } catch (error) {
      logger.warn({ err: error, tickers: chunk }, 'Yahoo batch fetch failed');

      // Transient provider errors: extend usable stale data only — do not
      // negative-cache, so the next request can retry Yahoo.
      for (const ticker of chunk) {
        const staleQuote = getCachedQuoteEvenIfExpired(ticker);
        if (staleQuote && staleQuote.price > 0) {
          setCachedQuote(ticker, staleQuote, now);
        }
      }
    }
  }
}

async function drainPendingRefreshQueue(): Promise<void> {
  while (pendingRefreshTickers.size > 0) {
    if (!hasYahooBudget()) {
      logger.warn('Yahoo minute budget exhausted — serving stale quotes for remaining tickers');
      return;
    }

    const minGapWaitMs = getMinGapWaitMs();
    if (minGapWaitMs > 0) {
      await sleep(minGapWaitMs);
      continue;
    }

    const batch = [...pendingRefreshTickers];
    pendingRefreshTickers.clear();
    await fetchTickersFromYahoo(batch);
    lastYahooFetchAt = Date.now();
  }
}

function startBackgroundRefreshIfNeeded(): void {
  if (pendingRefreshTickers.size === 0 || activeYahooFetch) {
    return;
  }

  activeYahooFetch = drainPendingRefreshQueue().finally(() => {
    activeYahooFetch = null;
  });
}

async function ensurePendingTickersRefreshed(): Promise<void> {
  // A concurrent drain may finish before our tickers were included in its batch.
  // Keep awaiting/starting drains until the queue for pending tickers is empty.
  let safetyCounter = 0;
  while ((pendingRefreshTickers.size > 0 || activeYahooFetch) && safetyCounter < 8) {
    safetyCounter += 1;

    if (!activeYahooFetch && pendingRefreshTickers.size > 0) {
      startBackgroundRefreshIfNeeded();
    }

    if (activeYahooFetch) {
      await activeYahooFetch;
      continue;
    }

    break;
  }
}

function queueStaleTickerRefresh(staleTickers: string[]): void {
  if (staleTickers.length === 0) {
    return;
  }

  for (const ticker of staleTickers) {
    pendingRefreshTickers.add(ticker);
  }

  startBackgroundRefreshIfNeeded();
}

function mapTickersToQuotes(tickers: string[]): StockQuote[] {
  return tickers.map((ticker) => {
    const entry = quoteCache.get(ticker);
    return entry?.quote ?? buildEmptyStockQuote(ticker);
  });
}

function hasPositiveCachedPrice(ticker: string): boolean {
  const price = quoteCache.get(ticker)?.quote.price;
  return typeof price === 'number' && price > 0;
}

/**
 * Returns quotes for the requested tickers using a shared server-side cache.
 * Concurrent callers coalesce into one refresh queue to respect Yahoo rate limits.
 * A ticker that already has a positive price can be served stale while refresh runs.
 * A ticker with no price blocks the response, so a warm neighbour cannot make the
 * rest of the batch come back empty.
 */
export async function getCachedStockQuotes(tickers: string[]): Promise<StockQuote[]> {
  const normalized = [...new Set(tickers.map((ticker) => ticker.toUpperCase()))];
  if (normalized.length === 0) return [];

  const now = Date.now();
  const staleTickers: string[] = [];

  for (const ticker of normalized) {
    const entry = quoteCache.get(ticker);
    // Empty (negative-cached) quotes stay fresh until TTL so invalid tickers
    // do not re-hit Yahoo on every request.
    if (!entry || entry.expiresAt <= now) {
      staleTickers.push(ticker);
    }
  }

  if (staleTickers.length > 0) {
    queueStaleTickerRefresh(staleTickers);

    const needsBlockingRefresh = staleTickers.some((ticker) => !hasPositiveCachedPrice(ticker));
    if (needsBlockingRefresh) {
      await ensurePendingTickersRefreshed();
    }
  }

  return mapTickersToQuotes(normalized);
}

export async function getCachedStockQuote(ticker: string): Promise<StockQuote> {
  const [quote] = await getCachedStockQuotes([ticker.toUpperCase()]);
  return quote;
}

/** @internal Test helper — resets in-memory cache and Yahoo rate-limit state. */
export function clearQuoteCacheForTests(): void {
  quoteCache.clear();
  yahooCallTimestamps.length = 0;
  pendingRefreshTickers.clear();
  lastYahooFetchAt = 0;
  activeYahooFetch = null;
}
