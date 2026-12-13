import { buildImportSchemaPrompt } from '../../../services/geminiClient.js';
import {
  buildGdprSafeSchemaSample,
  maskSchemaSampleCell,
} from '../../../services/brokerParsers/importSchemaSample.js';
import {
  IMPORT_AI_SCHEMA_SAMPLE_ROWS,
  IMPORT_SCHEMA_MASK_DATE,
  IMPORT_SCHEMA_MASK_EMAIL,
  IMPORT_SCHEMA_MASK_ID,
  IMPORT_SCHEMA_MASK_NUMBER,
  IMPORT_SCHEMA_MASK_TEXT,
  IMPORT_SCHEMA_MASK_TICKER,
} from '../../../constants.js';
import type { SafeSheetData } from '../../../utils/excelSafeReader.js';

function sheet(rows: unknown[][]): SafeSheetData {
  return { sheetName: 'Sheet1', rows };
}

describe('maskSchemaSampleCell', () => {
  it('turns numbers, dates, and money into masks and keeps the currency code', () => {
    expect(maskSchemaSampleCell(12.5)).toBe(IMPORT_SCHEMA_MASK_NUMBER);
    expect(maskSchemaSampleCell('1,861.0141')).toBe(IMPORT_SCHEMA_MASK_NUMBER);
    expect(maskSchemaSampleCell('2024-06-03')).toBe(IMPORT_SCHEMA_MASK_DATE);
    expect(maskSchemaSampleCell('03/06/2024')).toBe(IMPORT_SCHEMA_MASK_DATE);
    expect(maskSchemaSampleCell('USD 340.61')).toBe(`USD ${IMPORT_SCHEMA_MASK_NUMBER}`);
    expect(maskSchemaSampleCell('340.61 EUR')).toBe(`EUR ${IMPORT_SCHEMA_MASK_NUMBER}`);
    expect(maskSchemaSampleCell('AAPL')).toBe(IMPORT_SCHEMA_MASK_TICKER);
    expect(maskSchemaSampleCell('BRK.B')).toBe(IMPORT_SCHEMA_MASK_TICKER);
  });

  it('keeps buy, sell, and currency codes', () => {
    expect(maskSchemaSampleCell('BUY - MARKET')).toBe('BUY - MARKET');
    expect(maskSchemaSampleCell('SELL')).toBe('SELL');
    expect(maskSchemaSampleCell('USD')).toBe('USD');
    expect(maskSchemaSampleCell('EUR')).toBe('EUR');
  });
});

describe('buildGdprSafeSchemaSample', () => {
  it('limits the sample to the first rows and masks a long text cell', () => {
    const longCell = 'A'.repeat(80);
    const rows = Array.from({ length: IMPORT_AI_SCHEMA_SAMPLE_ROWS + 30 }, (_, index) => [
      `row-${index}`,
      longCell,
    ]);

    const sample = buildGdprSafeSchemaSample(sheet(rows));

    expect(sample.sampleRows).toHaveLength(IMPORT_AI_SCHEMA_SAMPLE_ROWS);
    expect(sample.columnCount).toBe(2);
    expect(sample.sampleRows[0][1]).toBe(IMPORT_SCHEMA_MASK_TEXT);
    expect(JSON.stringify(sample.sampleRows)).not.toContain(longCell);
    expect(JSON.stringify(sample.sampleRows)).not.toContain('row-0');
  });

  it('drops the account number, email, and name from the statement header', () => {
    const sample = buildGdprSafeSchemaSample(
      sheet([
        ['Account: U1234567', 'Name: Ada Lovelace', 'ada@example.com'],
        ['Date', 'Ticker', 'Type', 'Quantity', 'Price per share', 'Currency'],
        ['2024-06-03T13:30:06.672Z', 'AAPL', 'BUY - MARKET', 1.5, 'USD 340.61', 'USD'],
      ])
    );

    const serialized = JSON.stringify(sample.sampleRows);
    expect(serialized).not.toContain('U1234567');
    expect(serialized).not.toContain('Ada');
    expect(serialized).not.toContain('Lovelace');
    expect(serialized).not.toContain('ada@example.com');
    expect(sample.sampleRows[0].slice(0, 3)).toEqual([
      IMPORT_SCHEMA_MASK_ID,
      IMPORT_SCHEMA_MASK_TEXT,
      IMPORT_SCHEMA_MASK_EMAIL,
    ]);
  });

  it('keeps column titles and buy/sell and masks the trade values', () => {
    const sample = buildGdprSafeSchemaSample(
      sheet([
        ['Date', 'Symbol', 'Side', 'Quantity', 'Price', 'Currency'],
        ['2024-06-03', 'AAPL', 'BUY', '10', 'USD 340.61', 'USD'],
        ['03/06/2024', 'MSFT', 'SELL', 2, '100.25', 'EUR'],
      ])
    );

    expect(sample.sampleRows[0]).toEqual([
      'Date',
      'Symbol',
      'Side',
      'Quantity',
      'Price',
      'Currency',
    ]);
    expect(sample.sampleRows[1]).toEqual([
      IMPORT_SCHEMA_MASK_DATE,
      IMPORT_SCHEMA_MASK_TICKER,
      'BUY',
      IMPORT_SCHEMA_MASK_NUMBER,
      `USD ${IMPORT_SCHEMA_MASK_NUMBER}`,
      'USD',
    ]);
    expect(sample.sampleRows[2][0]).toBe(IMPORT_SCHEMA_MASK_DATE);
    expect(sample.sampleRows[2][2]).toBe('SELL');
    expect(sample.sampleRows[2][3]).toBe(IMPORT_SCHEMA_MASK_NUMBER);
  });

  it('still gives the model headers, sides, and mask types in the prompt', () => {
    const sample = buildGdprSafeSchemaSample(
      sheet([
        ['Account: U1234567', 'Name: Ada Lovelace', 'ada@example.com', '', '', ''],
        ['Date', 'Ticker', 'Type', 'Quantity', 'Price per share', 'Currency'],
        ['2024-06-03', 'AAPL', 'BUY - MARKET', 1.5, 'USD 340.61', 'USD'],
        ['2024-06-04', 'MSFT', 'SELL - LIMIT', 2, '410.10', 'USD'],
      ])
    );
    const prompt = buildImportSchemaPrompt(sample);

    expect(prompt).toContain('NUMBER is a quantity or a price');
    expect(prompt).toContain('DATE is a date');
    expect(prompt).toContain('TICKER is a symbol');
    expect(prompt).toContain('Date');
    expect(prompt).toContain('Ticker');
    expect(prompt).toContain('Quantity');
    expect(prompt).toContain('Price per share');
    expect(prompt).toContain('BUY - MARKET');
    expect(prompt).toContain('SELL - LIMIT');
    expect(prompt).toContain(IMPORT_SCHEMA_MASK_DATE);
    expect(prompt).toContain(IMPORT_SCHEMA_MASK_TICKER);
    expect(prompt).toContain(`USD ${IMPORT_SCHEMA_MASK_NUMBER}`);
    expect(prompt).not.toContain('U1234567');
    expect(prompt).not.toContain('Ada');
    expect(prompt).not.toContain('ada@example.com');
    expect(prompt).not.toContain('Sample (cell values truncated)');
  });
});
