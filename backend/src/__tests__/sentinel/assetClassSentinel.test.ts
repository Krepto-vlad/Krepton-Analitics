/**
 * Live Yahoo check for known funds/shares. Runs only via `npm run test:sentinel`
 * (nightly workflow). Not part of CI unit coverage.
 *
 * GitHub-hosted runners are often blocked by Yahoo. An empty quote is a provider
 * outage, not a class-mapping change, so the check stops instead of failing every ticker.
 */
import { getStockAssetClass } from '../../services/assetClassService.js';
import { getStockQuote } from '../../services/stockService.js';

const YAHOO_PROBE_TICKER = 'AAPL';

const EXPECTED_BADGE_ASSET_CLASSES: ReadonlyArray<{
  ticker: string;
  assetClasses: readonly string[];
}> = [
  { ticker: 'AAPL', assetClasses: ['equities'] },
  { ticker: 'VOO', assetClasses: ['equities', 'sp500'] },
  { ticker: 'VTI', assetClasses: ['equities', 'us_total'] },
  { ticker: 'VXUS', assetClasses: ['equities', 'intl_stock'] },
  { ticker: 'TLT', assetClasses: ['lt_bonds'] },
  { ticker: 'IEF', assetClasses: ['it_bonds'] },
  { ticker: 'BND', assetClasses: ['core_bond'] },
  { ticker: 'GLD', assetClasses: ['gold'] },
  { ticker: 'DBC', assetClasses: ['commodities'] },
  { ticker: 'SHY', assetClasses: ['cash'] },
  { ticker: 'BIL', assetClasses: ['tbill'] },
  { ticker: 'UPRO', assetClasses: [] },
];

async function yahooQuoteIsAvailable(ticker: string): Promise<boolean> {
  try {
    await getStockQuote(ticker);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error';
    console.warn(
      `Asset-class sentinel skipped: Yahoo did not return a quote for ${ticker} (${message}).`
    );
    return false;
  }
}

describe('asset-class Yahoo sentinel', () => {
  it('classifies known tickers when Yahoo answers', async () => {
    const yahooIsAvailable = await yahooQuoteIsAvailable(YAHOO_PROBE_TICKER);
    if (!yahooIsAvailable) {
      return;
    }

    for (const { ticker, assetClasses } of EXPECTED_BADGE_ASSET_CLASSES) {
      const result = await getStockAssetClass(ticker);
      expect({
        ticker,
        assetClasses: result.badges.map((badge) => badge.assetClass),
      }).toEqual({
        ticker,
        assetClasses: [...assetClasses],
      });
    }
  });
});
