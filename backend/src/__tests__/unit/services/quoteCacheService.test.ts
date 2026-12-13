const mockQuote = jest.fn();

jest.mock('yahoo-finance2', () =>
  jest.fn().mockImplementation(() => ({
    quote: (...args: unknown[]) => mockQuote(...args),
  }))
);

import { YAHOO_QUOTE_CACHE_TTL_MS, YAHOO_QUOTE_MIN_FETCH_GAP_MS } from '../../../constants.js';
import {
  clearQuoteCacheForTests,
  getCachedStockQuote,
  getCachedStockQuotes,
} from '../../../services/quoteCacheService.js';

function yahooRow(symbol: string, price: number, previousClose = 100): Record<string, unknown> {
  return {
    symbol,
    longName: `${symbol} Inc.`,
    regularMarketPrice: price,
    regularMarketPreviousClose: previousClose,
    regularMarketVolume: 1_000,
    currency: 'USD',
    companyLogoUrl: 'https://example.com/logo.png',
  };
}

describe('quoteCacheService', () => {
  beforeEach(() => {
    mockQuote.mockReset();
    clearQuoteCacheForTests();
  });

  it('returns an empty list without calling Yahoo', async () => {
    await expect(getCachedStockQuotes([])).resolves.toEqual([]);
    expect(mockQuote).not.toHaveBeenCalled();
  });

  it('fetches, maps, and caches a quote so the second call is a cache hit', async () => {
    mockQuote.mockResolvedValue(yahooRow('AAPL', 150, 100));

    const first = await getCachedStockQuote('aapl');
    const second = await getCachedStockQuote('AAPL');

    expect(mockQuote).toHaveBeenCalledTimes(1);
    expect(first).toEqual(
      expect.objectContaining({
        ticker: 'AAPL',
        name: 'AAPL Inc.',
        price: 150,
        change: 50,
        changePercent: 50,
        currency: 'USD',
        logoUrl: 'https://example.com/logo.png',
      })
    );
    expect(second).toEqual(first);
  });

  it('negative-caches a Yahoo miss so invalid tickers do not re-hit the provider', async () => {
    mockQuote.mockResolvedValue([]);

    const first = await getCachedStockQuote('ZZZZ');
    const second = await getCachedStockQuote('ZZZZ');

    expect(mockQuote).toHaveBeenCalledTimes(1);
    expect(first.price).toBe(0);
    expect(first.ticker).toBe('ZZZZ');
    expect(second.price).toBe(0);
  });

  it('waits for cold tickers even when another symbol in the batch is already cached', async () => {
    mockQuote.mockResolvedValueOnce(yahooRow('MSFT', 400));
    await getCachedStockQuote('MSFT');

    const originalNow = Date.now;
    const afterGap = originalNow() + YAHOO_QUOTE_MIN_FETCH_GAP_MS;
    Date.now = () => afterGap;
    try {
      mockQuote.mockResolvedValueOnce(yahooRow('TTWO', 230));
      const quotes = await getCachedStockQuotes(['MSFT', 'TTWO']);

      expect(mockQuote).toHaveBeenCalledTimes(2);
      expect(quotes.find((quote) => quote.ticker === 'MSFT')?.price).toBe(400);
      expect(quotes.find((quote) => quote.ticker === 'TTWO')?.price).toBe(230);
    } finally {
      Date.now = originalNow;
    }
  });

  it('returns a positive stale quote without waiting for the background refresh', async () => {
    mockQuote.mockResolvedValueOnce(yahooRow('AAPL', 150));
    await getCachedStockQuote('AAPL');

    const originalNow = Date.now;
    const expiredAt = originalNow() + YAHOO_QUOTE_CACHE_TTL_MS + 1;
    Date.now = () => expiredAt;

    let releaseYahoo: (value: unknown) => void = () => undefined;
    mockQuote.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseYahoo = resolve;
        })
    );

    try {
      const quotes = await getCachedStockQuotes(['AAPL']);
      expect(quotes[0]?.price).toBe(150);
      releaseYahoo(yahooRow('AAPL', 180));
      await Promise.resolve();
    } finally {
      Date.now = originalNow;
    }
  });

  it('serves an empty quote when Yahoo throws and there is no stale price', async () => {
    mockQuote.mockRejectedValue(new Error('yahoo down'));

    const quote = await getCachedStockQuote('MSFT');

    expect(quote.price).toBe(0);
    expect(quote.ticker).toBe('MSFT');
  });
});
