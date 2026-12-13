import {
  ALLOWED_CURRENCIES,
  IMPORT_AI_SCHEMA_MAX_CELL_CHARS,
  IMPORT_AI_SCHEMA_SAMPLE_ROWS,
  IMPORT_SCHEMA_ALLOWED_CELL_WORDS,
  IMPORT_SCHEMA_DATE_PATTERN,
  IMPORT_SCHEMA_EMAIL_PATTERN,
  IMPORT_SCHEMA_HEADER_CELL_MAX_CHARS,
  IMPORT_SCHEMA_HEADER_CELL_PATTERN,
  IMPORT_SCHEMA_HEADER_ROW_MIN_FRACTION,
  IMPORT_SCHEMA_ID_PATTERN,
  IMPORT_SCHEMA_MASK_DATE,
  IMPORT_SCHEMA_MASK_EMAIL,
  IMPORT_SCHEMA_MASK_ID,
  IMPORT_SCHEMA_MASK_NUMBER,
  IMPORT_SCHEMA_MASK_TEXT,
  IMPORT_SCHEMA_MASK_TICKER,
  IMPORT_SCHEMA_NUMBER_PATTERN,
  IMPORT_SCHEMA_TICKER_PATTERN,
  IMPORT_SCHEMA_TRADE_SIDE_PATTERN,
} from '../../constants.js';
import type { SafeSheetData } from '../../utils/excelSafeReader.js';
import { sanitizeText } from './parseUtils.js';

const ALLOWED_CELL_WORDS = new Set<string>(IMPORT_SCHEMA_ALLOWED_CELL_WORDS);
const CURRENCY_CODES = new Set<string>(ALLOWED_CURRENCIES);

const CURRENCY_AMOUNT_PREFIX = new RegExp(
  `^(${ALLOWED_CURRENCIES.join('|')})\\s+[+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?$`,
  'i'
);
const CURRENCY_AMOUNT_SUFFIX = new RegExp(
  `^[+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?\\s+(${ALLOWED_CURRENCIES.join('|')})$`,
  'i'
);

function normalizeCellWord(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function isPreservedWord(value: string): boolean {
  return (
    ALLOWED_CELL_WORDS.has(normalizeCellWord(value)) ||
    CURRENCY_CODES.has(value.toUpperCase()) ||
    IMPORT_SCHEMA_TRADE_SIDE_PATTERN.test(value)
  );
}

function isShortHeaderText(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= IMPORT_SCHEMA_HEADER_CELL_MAX_CHARS &&
    IMPORT_SCHEMA_HEADER_CELL_PATTERN.test(value)
  );
}

function isHeaderRow(cells: readonly string[]): boolean {
  const filled = cells.filter((cell) => cell.length > 0);
  if (filled.length === 0) {
    return false;
  }

  const headerLike = filled.filter((cell) => isShortHeaderText(cell)).length;
  return headerLike / filled.length > IMPORT_SCHEMA_HEADER_ROW_MIN_FRACTION;
}

function currencyNumberMask(code: string): string {
  return `${code.toUpperCase()} ${IMPORT_SCHEMA_MASK_NUMBER}`;
}

/**
 * Replaces a statement cell with a type token.
 * Column titles, buy/sell, and USD/EUR stay readable. Everything else is a mask.
 */
export function maskSchemaSampleCell(cell: unknown): string {
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    return IMPORT_SCHEMA_MASK_DATE;
  }

  if (typeof cell === 'number' && Number.isFinite(cell)) {
    return IMPORT_SCHEMA_MASK_NUMBER;
  }

  const text = sanitizeText(cell, IMPORT_AI_SCHEMA_MAX_CELL_CHARS);
  if (!text) {
    return '';
  }

  if (isPreservedWord(text)) {
    return text;
  }

  if (IMPORT_SCHEMA_EMAIL_PATTERN.test(text)) {
    return IMPORT_SCHEMA_MASK_EMAIL;
  }

  if (IMPORT_SCHEMA_DATE_PATTERN.test(text)) {
    return IMPORT_SCHEMA_MASK_DATE;
  }

  const prefixedAmount = text.match(CURRENCY_AMOUNT_PREFIX);
  if (prefixedAmount?.[1]) {
    return currencyNumberMask(prefixedAmount[1]);
  }

  const suffixedAmount = text.match(CURRENCY_AMOUNT_SUFFIX);
  if (suffixedAmount?.[1]) {
    return currencyNumberMask(suffixedAmount[1]);
  }

  if (IMPORT_SCHEMA_NUMBER_PATTERN.test(text)) {
    return IMPORT_SCHEMA_MASK_NUMBER;
  }

  if (IMPORT_SCHEMA_TICKER_PATTERN.test(text)) {
    return IMPORT_SCHEMA_MASK_TICKER;
  }

  if (IMPORT_SCHEMA_ID_PATTERN.test(text)) {
    return IMPORT_SCHEMA_MASK_ID;
  }

  return IMPORT_SCHEMA_MASK_TEXT;
}

/**
 * GDPR-safe sample for Gemini schema inference.
 * Only the first rows are kept, and cell values are masked.
 * Never log or persist this sample beyond the in-flight AI request.
 */
export function buildGdprSafeSchemaSample(sheetData: SafeSheetData): {
  sampleRows: string[][];
  columnCount: number;
} {
  const rawSample = sheetData.rows.slice(0, IMPORT_AI_SCHEMA_SAMPLE_ROWS);
  const columnCount = Math.max(...rawSample.map((row) => row.length), 0);
  const sanitizedRows = rawSample.map((row) =>
    Array.from({ length: columnCount }, (_, columnIndex) =>
      sanitizeText(row[columnIndex], IMPORT_AI_SCHEMA_MAX_CELL_CHARS)
    )
  );

  const sampleRows = rawSample.map((row, rowIndex) => {
    const headerRow = isHeaderRow(sanitizedRows[rowIndex] ?? []);
    return Array.from({ length: columnCount }, (_, columnIndex) => {
      const sanitized = sanitizedRows[rowIndex]?.[columnIndex] ?? '';
      if (headerRow && isShortHeaderText(sanitized)) {
        return sanitized;
      }

      return maskSchemaSampleCell(row[columnIndex]);
    });
  });

  return {
    sampleRows,
    columnCount,
  };
}
