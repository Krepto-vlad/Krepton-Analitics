import { SPLIT_SHARE_EPSILON } from '../constants.js';
import {
  deletePositionRowOnly,
  getPositionByTicker,
  getTransactionsByTicker,
  insertPositionFromLedger,
  updatePosition,
} from '../repositories/portfolioRepository.js';
import type { TransactionRow } from '../types/portfolio.types.js';
import { normalizeTradeDate } from '../utils/tradeFingerprint.js';
import { replayPositionLedger, type PositionLedgerEvent } from './positionLedgerMath.js';
import { planSplitAdjustments } from './splitBasis.js';
import { getSplitContext } from './stockSplitService.js';

export function ledgerEventsFromRows(rows: readonly TransactionRow[]): PositionLedgerEvent[] {
  const events: PositionLedgerEvent[] = [];

  for (const row of rows) {
    const date = normalizeTradeDate(row.transaction_date) ?? normalizeTradeDate(row.created_at);
    const shares = Number(row.shares);
    const pricePerShare = Number(row.price_per_share);
    if (!date || !Number.isFinite(shares) || !Number.isFinite(pricePerShare)) {
      continue;
    }

    const type = row.transaction_type;
    if (type === 'SPLIT') {
      if (shares !== 0) {
        events.push({ date, type, shares, pricePerShare });
      }
      continue;
    }

    if ((type === 'BUY' || type === 'SELL') && shares > 0 && pricePerShare > 0) {
      events.push({ date, type, shares, pricePerShare });
    }
  }

  return events;
}

function sameLot(left: number, right: number): boolean {
  return Math.abs(left - right) <= SPLIT_SHARE_EPSILON;
}

/**
 * Rebuilds the open lot for one ticker from its ledger.
 * Split rows that belong to a statement already using the new share count are left out.
 */
export async function syncPositionFromTransactions(
  portfolioId: string,
  ticker: string
): Promise<void> {
  const transactions = await getTransactionsByTicker(portfolioId, ticker);
  const existingPosition = await getPositionByTicker(portfolioId, ticker);
  const events = ledgerEventsFromRows(transactions);
  if (events.length === 0) {
    if (existingPosition) {
      await deletePositionRowOnly(existingPosition.id, portfolioId);
    }
    return;
  }

  const earliestDate = events.map((event) => event.date).sort()[0];
  const context = await getSplitContext(ticker, earliestDate);
  const plan = planSplitAdjustments(events, context.splits, context.closes);
  const state = replayPositionLedger(events, plan.skipSplitDates);

  if (!state) {
    if (existingPosition) {
      await deletePositionRowOnly(existingPosition.id, portfolioId);
    }
    return;
  }

  const currency = (existingPosition?.currency ??
    transactions.find((row) => row.transaction_type === 'BUY')?.currency ??
    transactions[0]?.currency ??
    'USD') as 'USD' | 'EUR';
  const companyName =
    transactions.find((row) => row.transaction_type === 'BUY')?.company_name ??
    transactions[0]?.company_name ??
    ticker;

  if (
    existingPosition &&
    sameLot(Number(existingPosition.shares), state.shares) &&
    sameLot(Number(existingPosition.avg_buy_price), state.avgBuyPrice)
  ) {
    return;
  }

  if (!existingPosition) {
    await insertPositionFromLedger(portfolioId, {
      ticker,
      companyName,
      shares: state.shares,
      avgBuyPrice: state.avgBuyPrice,
      currency,
      entryDate: state.entryDate,
      sector: null,
    });
    return;
  }

  await updatePosition(existingPosition.id, portfolioId, {
    shares: state.shares,
    avgBuyPrice: state.avgBuyPrice,
    currency,
    entryDate: state.entryDate ?? undefined,
  });
}
