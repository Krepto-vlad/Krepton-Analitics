import { TRANSACTION_SOURCE_YAHOO } from '../constants.js';
import { logger } from '../utils/logger.js';
import {
  addTransaction,
  getAllTransactionsForDedup,
  getTransactionsByTicker,
} from '../repositories/portfolioRepository.js';
import { normalizeTickerSymbol } from '../utils/tickerValidation.js';
import { ledgerEventsFromRows, syncPositionFromTransactions } from './positionSync.js';
import { adjustClosesToCurrentBasis, planSplitAdjustments, type SplitPlan } from './splitBasis.js';
import { getSplitContext } from './stockSplitService.js';

export interface SplitReconcileResult {
  equityAdjustedTickers: Set<string>;
  comparisonAdjustedTickers: Set<string>;
}

const inflight = new Map<string, Promise<SplitReconcileResult>>();

/**
 * Writes Yahoo split rows the statement never had, then rebuilds open lots.
 * Parallel reads of one portfolio share a single run so a split is stored once.
 */
export function reconcilePortfolioSplits(portfolioId: string): Promise<SplitReconcileResult> {
  const pending = inflight.get(portfolioId);
  if (pending) {
    return pending;
  }

  const run = reconcilePortfolioSplitsBody(portfolioId).finally(() => {
    inflight.delete(portfolioId);
  });
  inflight.set(portfolioId, run);
  return run;
}

async function reconcilePortfolioSplitsBody(portfolioId: string): Promise<SplitReconcileResult> {
  const equityAdjustedTickers = new Set<string>();
  const comparisonAdjustedTickers = new Set<string>();

  let rows;
  try {
    rows = await getAllTransactionsForDedup(portfolioId);
  } catch (error) {
    logger.warn({ err: error, portfolioId }, 'Split reconciliation skipped');
    return { equityAdjustedTickers, comparisonAdjustedTickers };
  }

  const tickers = [
    ...new Set(
      rows.map((row) => normalizeTickerSymbol(row.ticker)).filter((ticker) => ticker.length > 0)
    ),
  ];

  for (const ticker of tickers) {
    try {
      const plan = await reconcileTicker(portfolioId, ticker);
      if (plan.adjustEquityCloses) {
        equityAdjustedTickers.add(ticker);
      }
      if (plan.adjustComparisonCloses) {
        comparisonAdjustedTickers.add(ticker);
      }
    } catch (error) {
      logger.warn({ err: error, portfolioId, ticker }, 'Split reconciliation failed for ticker');
    }
  }

  return { equityAdjustedTickers, comparisonAdjustedTickers };
}

async function reconcileTicker(portfolioId: string, ticker: string): Promise<SplitPlan> {
  const transactions = await getTransactionsByTicker(portfolioId, ticker);
  const events = ledgerEventsFromRows(transactions);
  const earliestDate = events.map((event) => event.date).sort()[0];
  const context = earliestDate
    ? await getSplitContext(ticker, earliestDate)
    : { splits: [], closes: new Map<string, number>() };
  const plan = planSplitAdjustments(events, context.splits, context.closes);

  if (plan.insert.length === 0) {
    if (plan.skipSplitDates.length > 0) {
      await syncPositionFromTransactions(portfolioId, ticker);
    }
    return plan;
  }

  const sample = transactions.find((row) => row.transaction_type === 'BUY') ?? transactions[0];
  const companyName = sample?.company_name ?? ticker;
  const currency = sample?.currency === 'EUR' ? 'EUR' : 'USD';

  for (const split of plan.insert) {
    await addTransaction(portfolioId, {
      ticker,
      companyName,
      shares: split.shares,
      pricePerShare: 0,
      currency,
      transactionDate: split.date,
      transactionType: 'SPLIT',
      source: TRANSACTION_SOURCE_YAHOO,
    });
  }

  logger.info(
    { portfolioId, ticker, splitCount: plan.insert.length },
    'Recorded Yahoo stock splits on the ledger'
  );

  await syncPositionFromTransactions(portfolioId, ticker);
  return plan;
}

export async function adjustTickerCloses(
  ticker: string,
  closes: Record<string, number>
): Promise<Record<string, number>> {
  const context = await getSplitContext(ticker);
  return adjustClosesToCurrentBasis(closes, context.splits);
}
