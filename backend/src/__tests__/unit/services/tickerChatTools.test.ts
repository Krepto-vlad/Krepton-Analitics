const mockGetCachedStockQuote = jest.fn();
const mockGetPortfolioNews = jest.fn();
const mockFindOrCreatePortfolioAccount = jest.fn();
const mockGetPositionsByPortfolioId = jest.fn();

jest.mock('../../../services/quoteCacheService.js', () => ({
  getCachedStockQuote: (...args: unknown[]) => mockGetCachedStockQuote(...args),
}));

jest.mock('../../../services/newsService.js', () => ({
  getPortfolioNews: (...args: unknown[]) => mockGetPortfolioNews(...args),
}));

jest.mock('../../../repositories/portfolioRepository.js', () => ({
  findOrCreatePortfolioAccount: (...args: unknown[]) => mockFindOrCreatePortfolioAccount(...args),
  getPositionsByPortfolioId: (...args: unknown[]) => mockGetPositionsByPortfolioId(...args),
}));

jest.mock('../../../utils/portfolioOwnerToken.js', () => ({
  computePortfolioOwnerToken: jest.fn(() => 'owner-token'),
}));

import { AI_CHAT_TOOL_GET_HOLDING, AI_CHAT_TOOL_GET_QUOTE } from '../../../constants.js';
import { executeTickerChatTool } from '../../../services/tickerChatTools.js';
import type { TickerChatPromptContext } from '../../../types/ai.types.js';

function context(overrides: Partial<TickerChatPromptContext> = {}): TickerChatPromptContext {
  return {
    ticker: 'AAPL',
    companyName: 'Apple Inc.',
    currency: 'USD',
    price: 190,
    changePercent: 1,
    marketState: 'REGULAR',
    exchange: 'NMS',
    holding: {
      shares: 5,
      avgBuyPrice: 150,
      currency: 'USD',
      unrealizedPnlPercent: 26.6,
    },
    includeHoldingContext: true,
    history: [],
    userMessage: 'How many shares do I have?',
    userId: 'user-1',
    ...overrides,
  };
}

describe('executeTickerChatTool', () => {
  beforeEach(() => {
    mockGetCachedStockQuote.mockReset();
    mockGetPortfolioNews.mockReset();
    mockFindOrCreatePortfolioAccount.mockReset();
    mockGetPositionsByPortfolioId.mockReset();
  });

  it('returns the live quote', async () => {
    mockGetCachedStockQuote.mockResolvedValue({
      symbol: 'NVDA',
      name: 'NVIDIA',
      price: 120,
      changePercent: 2,
      currency: 'USD',
    });

    await expect(
      executeTickerChatTool(AI_CHAT_TOOL_GET_QUOTE, { ticker: 'nvda' }, context())
    ).resolves.toEqual({
      found: true,
      ticker: 'NVDA',
      name: 'NVIDIA',
      price: 120,
      changePercent: 2,
      currency: 'USD',
    });
  });

  it('does not read the portfolio when sharing is off', async () => {
    await expect(
      executeTickerChatTool(
        AI_CHAT_TOOL_GET_HOLDING,
        { ticker: 'AAPL' },
        context({ includeHoldingContext: false })
      )
    ).resolves.toEqual({ shared: false });

    expect(mockGetPositionsByPortfolioId).not.toHaveBeenCalled();
  });

  it('rejects a ticker that is not a symbol', async () => {
    await expect(
      executeTickerChatTool(AI_CHAT_TOOL_GET_QUOTE, { ticker: 'not a ticker' }, context())
    ).resolves.toEqual({ error: 'Ticker is missing or invalid' });
  });
});
