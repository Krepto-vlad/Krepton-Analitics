import { parseTradeDate } from '../../../services/brokerParsers/parseUtils.js';

describe('parseTradeDate', () => {
  it('reads an Excel serial day as a calendar date', () => {
    expect(parseTradeDate(44927)).toBe('2023-01-01');
    expect(parseTradeDate(44927.5)).toBe('2023-01-01');
  });

  it('keeps text dates that are already calendar values', () => {
    expect(parseTradeDate('2026-01-02')).toBe('2026-01-02');
    expect(parseTradeDate('02/01/2026')).toBe('2026-01-02');
  });

  it('rejects numbers outside the Excel serial range', () => {
    expect(parseTradeDate(0)).toBeNull();
    expect(parseTradeDate(Number.NaN)).toBeNull();
  });
});
