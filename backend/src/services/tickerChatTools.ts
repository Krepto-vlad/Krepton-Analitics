import {
  AI_CHAT_TOOL_GET_HEADLINES,
  AI_CHAT_TOOL_GET_HOLDING,
  AI_CHAT_TOOL_GET_QUOTE,
  AI_CHAT_TOOL_HEADLINE_LIMIT,
  LOG_EVENT,
} from '../constants.js';
import {
  findOrCreatePortfolioAccount,
  getPositionsByPortfolioId,
} from '../repositories/portfolioRepository.js';
import type { TickerChatHoldingContext, TickerChatPromptContext } from '../types/ai.types.js';
import { logger } from '../utils/logger.js';
import { computePortfolioOwnerToken } from '../utils/portfolioOwnerToken.js';
import { isValidTickerSymbol, normalizeTickerSymbol } from '../utils/tickerValidation.js';
import { getPortfolioNews } from './newsService.js';
import { getCachedStockQuote } from './quoteCacheService.js';

export const TICKER_CHAT_FUNCTION_DECLARATIONS = [
  {
    name: AI_CHAT_TOOL_GET_QUOTE,
    description:
      'Live quote for one ticker. Call this before stating a price that was not provided.',
    parameters: {
      type: 'OBJECT',
      properties: {
        ticker: { type: 'STRING', description: 'Yahoo ticker, such as AAPL or ^GSPC' },
      },
      required: ['ticker'],
    },
  },
  {
    name: AI_CHAT_TOOL_GET_HOLDING,
    description:
      "The signed-in user's shares and average buy price for one ticker. Call this before stating a position.",
    parameters: {
      type: 'OBJECT',
      properties: {
        ticker: { type: 'STRING', description: 'Yahoo ticker' },
      },
      required: ['ticker'],
    },
  },
  {
    name: AI_CHAT_TOOL_GET_HEADLINES,
    description: 'Recent headlines for one ticker. Call this before mentioning a news event.',
    parameters: {
      type: 'OBJECT',
      properties: {
        ticker: { type: 'STRING', description: 'Yahoo ticker' },
      },
      required: ['ticker'],
    },
  },
] as const;

function readTickerArgument(args: Record<string, unknown>): string | null {
  const rawTicker = args.ticker;
  if (typeof rawTicker !== 'string') {
    return null;
  }

  const ticker = normalizeTickerSymbol(rawTicker);
  if (!isValidTickerSymbol(ticker)) {
    return null;
  }

  return ticker;
}

async function lookupHolding(
  userId: string,
  ticker: string,
  currentPrice: number
): Promise<TickerChatHoldingContext | null> {
  const ownerToken = computePortfolioOwnerToken(userId);
  const portfolioId = await findOrCreatePortfolioAccount(ownerToken);
  const positions = await getPositionsByPortfolioId(portfolioId);
  const matchingPositions = positions.filter(
    (position) => position.ticker.trim().toUpperCase() === ticker
  );

  if (matchingPositions.length === 0) {
    return null;
  }

  const shares = matchingPositions.reduce((sum, position) => sum + parseFloat(position.shares), 0);
  if (shares <= 0) {
    return null;
  }

  const totalCost = matchingPositions.reduce(
    (sum, position) => sum + parseFloat(position.shares) * parseFloat(position.avg_buy_price),
    0
  );
  const avgBuyPrice = totalCost / shares;
  const unrealizedPnlPercent =
    avgBuyPrice > 0 ? ((currentPrice - avgBuyPrice) / avgBuyPrice) * 100 : 0;

  return {
    shares,
    avgBuyPrice,
    currency: matchingPositions[0]?.currency ?? 'USD',
    unrealizedPnlPercent,
  };
}

function holdingPayload(holding: TickerChatHoldingContext | null): Record<string, unknown> {
  if (!holding) {
    return { found: false };
  }

  return {
    found: true,
    shares: holding.shares,
    avgBuyPrice: holding.avgBuyPrice,
    currency: holding.currency,
    unrealizedPnlPercent: holding.unrealizedPnlPercent,
  };
}

async function getQuote(ticker: string): Promise<Record<string, unknown>> {
  const quote = await getCachedStockQuote(ticker);
  if (quote.price <= 0) {
    return { found: false, ticker };
  }

  return {
    found: true,
    ticker: quote.ticker || ticker,
    name: quote.name,
    price: quote.price,
    changePercent: quote.changePercent,
    currency: quote.currency,
  };
}

async function getHolding(
  context: TickerChatPromptContext,
  ticker: string
): Promise<Record<string, unknown>> {
  if (!context.includeHoldingContext || !context.userId) {
    return { shared: false };
  }

  if (ticker === context.ticker && context.holding) {
    return { shared: true, ticker, ...holdingPayload(context.holding) };
  }

  const quote = await getCachedStockQuote(ticker);
  const holding = await lookupHolding(context.userId, ticker, quote.price);
  return { shared: true, ticker, ...holdingPayload(holding) };
}

async function getHeadlines(ticker: string): Promise<Record<string, unknown>> {
  const items = await getPortfolioNews([ticker]);
  return {
    ticker,
    headlines: items.slice(0, AI_CHAT_TOOL_HEADLINE_LIMIT).map((item) => ({
      headline: item.headline,
      source: item.source,
      timeAgo: item.timeAgo,
    })),
  };
}

export async function executeTickerChatTool(
  name: string,
  args: Record<string, unknown>,
  context: TickerChatPromptContext
): Promise<Record<string, unknown>> {
  const ticker = readTickerArgument(args);
  logger.info({ event: LOG_EVENT.AI_CHAT_TOOL, tool: name, ticker }, 'AI chat tool called');

  if (!ticker) {
    return { error: 'Ticker is missing or invalid' };
  }

  try {
    if (name === AI_CHAT_TOOL_GET_QUOTE) {
      return await getQuote(ticker);
    }

    if (name === AI_CHAT_TOOL_GET_HOLDING) {
      return await getHolding(context, ticker);
    }

    if (name === AI_CHAT_TOOL_GET_HEADLINES) {
      return await getHeadlines(ticker);
    }

    return { error: 'Unknown tool' };
  } catch (error) {
    logger.warn(
      { event: LOG_EVENT.AI_CHAT_TOOL, tool: name, ticker, err: error },
      'AI chat tool failed'
    );
    return { error: 'Tool failed' };
  }
}
