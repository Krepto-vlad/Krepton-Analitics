import { AppError } from '../middleware/errorHandler.js';
import {
  IMPORT_DEFAULT_BROKER_ID,
  ISO_CALENDAR_DATE_LENGTH,
  SNAPTRADE_BROKER_ID,
  SNAPTRADE_CONFIRM_HOLDINGS_PREVIEW_MESSAGE,
} from '../constants.js';
import { computePortfolioOwnerToken } from '../utils/portfolioOwnerToken.js';
import { readSafeTabularBuffer } from '../utils/excelSafeReader.js';
import { buildTradeFingerprint, normalizeTradeDate } from '../utils/tradeFingerprint.js';
import { parseBrokerStatement } from './brokerParsers/index.js';
import { saveImportPreview, consumeImportPreview } from './importPreviewStore.js';
import {
  findOrCreatePortfolioAccount,
  getAllTransactionsForDedup,
} from '../repositories/portfolioRepository.js';
import { confirmImportedTrades } from './portfolioService.js';
import type {
  ImportPreviewResponse,
  ImportConfirmResponse,
  NormalizedTrade,
  SkippedImportRow,
} from '../types/import.types.js';

function fingerprintForTrade(trade: NormalizedTrade): string {
  return buildTradeFingerprint({
    ...trade,
    transactionDate: normalizeTradeDate(trade.transactionDate) ?? trade.transactionDate,
  });
}

/**
 * Walks the file the same way confirm does: a row is a duplicate when it
 * matches the portfolio or an earlier row in this file.
 */
function markDuplicateTrades(
  trades: NormalizedTrade[],
  existingFingerprints: Set<string>
): { trades: NormalizedTrade[]; duplicateCount: number } {
  const seenFingerprints = new Set(existingFingerprints);
  let duplicateCount = 0;

  const markedTrades = trades.map((trade) => {
    const fingerprint = fingerprintForTrade(trade);
    if (seenFingerprints.has(fingerprint)) {
      duplicateCount += 1;
      return { ...trade, isDuplicate: true };
    }

    seenFingerprints.add(fingerprint);
    return trade;
  });

  return { trades: markedTrades, duplicateCount };
}

function buildPreviewSummary(
  totalRows: number,
  trades: NormalizedTrade[],
  skipped: SkippedImportRow[],
  duplicateCount: number
): ImportPreviewResponse['summary'] {
  const buyCount = trades.filter((trade) => trade.transactionType === 'BUY').length;
  const sellCount = trades.filter((trade) => trade.transactionType === 'SELL').length;

  return {
    totalRows,
    tradeCount: trades.length,
    buyCount,
    sellCount,
    skippedCount: skipped.length,
    duplicateCount,
  };
}

export async function previewBrokerImport(
  userId: string,
  fileBuffer: Buffer,
  originalFilename: string
): Promise<ImportPreviewResponse> {
  const sheetData = readSafeTabularBuffer(fileBuffer, originalFilename);
  const parsed = await parseBrokerStatement(sheetData, userId);

  const ownerToken = computePortfolioOwnerToken(userId);
  const portfolioId = await findOrCreatePortfolioAccount(ownerToken);
  const existingTransactions = await getAllTransactionsForDedup(portfolioId);

  const existingFingerprints = new Set(
    existingTransactions.map((transaction) =>
      buildTradeFingerprint({
        ticker: transaction.ticker,
        transactionDate:
          normalizeTradeDate(transaction.transaction_date) ??
          transaction.created_at.toISOString().slice(0, ISO_CALENDAR_DATE_LENGTH),
        transactionType: transaction.transaction_type,
        shares: Number.parseFloat(transaction.shares),
        pricePerShare: Number.parseFloat(transaction.price_per_share),
      })
    )
  );

  const { trades: previewTrades, duplicateCount } = markDuplicateTrades(
    parsed.trades,
    existingFingerprints
  );
  const importId = saveImportPreview(userId, IMPORT_DEFAULT_BROKER_ID, parsed.trades);

  return {
    importId,
    broker: IMPORT_DEFAULT_BROKER_ID,
    parserMode: parsed.meta.mode,
    confidence: parsed.meta.confidence,
    warning: parsed.meta.warning,
    columnMapping: parsed.meta.columnMapping,
    trades: previewTrades,
    skipped: parsed.skipped,
    summary: buildPreviewSummary(
      sheetData.rows.length,
      parsed.trades,
      parsed.skipped,
      duplicateCount
    ),
  };
}

export async function confirmBrokerImport(
  userId: string,
  importId: string
): Promise<ImportConfirmResponse> {
  const preview = consumeImportPreview(importId, userId);
  if (!preview) {
    throw new AppError(404, 'Import preview expired or not found. Upload the file again.');
  }

  if (preview.broker === SNAPTRADE_BROKER_ID) {
    throw new AppError(400, SNAPTRADE_CONFIRM_HOLDINGS_PREVIEW_MESSAGE);
  }

  return confirmImportedTrades(userId, preview.broker, preview.trades);
}
