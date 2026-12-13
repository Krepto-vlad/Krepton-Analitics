import { buildIndexComparisonPoints } from '../../../services/indexComparisonMath.js';

describe('buildIndexComparisonPoints', () => {
  it('buys the index with the same cash on the first purchase and then lets both lines move', () => {
    const { points, invested } = buildIndexComparisonPoints(
      [{ date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 }],
      {
        MSFT: { '2024-05-09': 100, '2024-05-10': 110 },
      },
      { '2024-05-08': 400, '2024-05-09': 500, '2024-05-10': 550 }
    );

    expect(invested).toBe(100);
    expect(points).toEqual([
      { time: '2024-05-09', portfolioValue: 100, indexValue: 100 },
      { time: '2024-05-10', portfolioValue: 110, indexValue: 110 },
    ]);
  });

  it('applies a weekend purchase on the next session and ignores earlier index days', () => {
    const { points } = buildIndexComparisonPoints(
      [{ date: '2024-05-11', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 }],
      { MSFT: { '2024-05-13': 100, '2024-05-14': 110 } },
      { '2024-05-10': 400, '2024-05-13': 500, '2024-05-14': 510 }
    );

    expect(points.map((point) => point.time)).toEqual(['2024-05-13', '2024-05-14']);
    expect(points[0]).toEqual({ time: '2024-05-13', portfolioValue: 100, indexValue: 100 });
    expect(points[1].indexValue).toBe(102);
  });

  it('does not give the index profit the stock made before a same-day reinvestment', () => {
    const { points, invested } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'MSFT', shares: 1, amount: 120 },
        { date: '2024-05-10', type: 'BUY', ticker: 'AAPL', shares: 1, amount: 120 },
      ],
      {
        MSFT: { '2024-05-09': 100, '2024-05-10': 120 },
        AAPL: { '2024-05-10': 120 },
      },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(invested).toBe(100);
    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 120, indexValue: 100 });
  });

  it('puts sale proceeds back into the index when the index could raise that cash', () => {
    const { points } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'MSFT', shares: 1, amount: 120 },
        { date: '2024-05-10', type: 'BUY', ticker: 'AAPL', shares: 1, amount: 120 },
      ],
      {
        MSFT: { '2024-05-09': 100 },
        AAPL: { '2024-05-10': 120 },
      },
      { '2024-05-09': 500, '2024-05-10': 600 }
    );

    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 120, indexValue: 120 });
  });

  it('spends leftover sale cash on the next buy instead of treating it as new money', () => {
    const { points } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'MSFT', shares: 0.5, amount: 50 },
        { date: '2024-05-13', type: 'BUY', ticker: 'MSFT', shares: 0.5, amount: 50 },
      ],
      { MSFT: { '2024-05-09': 100, '2024-05-10': 100, '2024-05-13': 100 } },
      { '2024-05-09': 100, '2024-05-10': 100, '2024-05-13': 100 }
    );

    expect(points[2]).toEqual({ time: '2024-05-13', portfolioValue: 100, indexValue: 100 });
  });

  it('returns no points when the ledger has no buy', () => {
    expect(
      buildIndexComparisonPoints(
        [{ date: '2024-05-09', type: 'SELL', ticker: 'MSFT', shares: 1, amount: 100 }],
        { MSFT: { '2024-05-09': 100 } },
        { '2024-05-09': 500 }
      )
    ).toEqual({ points: [], invested: 0 });
  });

  it('changes the share count on a split without buying more of the index', () => {
    const { points, invested } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 10, amount: 100 },
        { date: '2024-05-10', type: 'SPLIT', ticker: 'MSFT', shares: -9, amount: 0 },
      ],
      { MSFT: { '2024-05-09': 10, '2024-05-10': 100 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(invested).toBe(100);
    expect(points[0]).toEqual({ time: '2024-05-09', portfolioValue: 100, indexValue: 100 });
    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 100, indexValue: 100 });
  });

  it('drops shares bought and sold on the same day', () => {
    const { points, invested } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-09', type: 'SELL', ticker: 'MSFT', shares: 1, amount: 100 },
      ],
      { MSFT: { '2024-05-09': 100, '2024-05-10': 180 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(invested).toBe(100);
    expect(points[0]).toEqual({ time: '2024-05-09', portfolioValue: 100, indexValue: 100 });
    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 100, indexValue: 100 });
  });

  it('closes a lot when the sale is larger than the shares still held', () => {
    const { points } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 2, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'MSFT', shares: 5, amount: 250 },
      ],
      { MSFT: { '2024-05-09': 50, '2024-05-10': 80 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 100, indexValue: 100 });
  });

  it('does not keep shares after a same-day reverse split and sale', () => {
    const { points, invested } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'ANGI', shares: 10, amount: 100 },
        { date: '2024-05-10', type: 'SPLIT', ticker: 'ANGI', shares: -9, amount: 0 },
        { date: '2024-05-10', type: 'SELL', ticker: 'ANGI', shares: 1, amount: 100 },
      ],
      { ANGI: { '2024-05-09': 10, '2024-05-10': 100 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(invested).toBe(100);
    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 100, indexValue: 100 });
  });

  it('ignores a sale of a ticker the line does not hold', () => {
    const { points } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'AAPL', shares: 4, amount: 400 },
      ],
      { MSFT: { '2024-05-09': 100, '2024-05-10': 110 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 110, indexValue: 100 });
  });

  it('keeps withdrawn cash on the portfolio line and only the cash the index could raise', () => {
    const { points } = buildIndexComparisonPoints(
      [
        { date: '2024-05-09', type: 'BUY', ticker: 'MSFT', shares: 1, amount: 100 },
        { date: '2024-05-10', type: 'SELL', ticker: 'MSFT', shares: 1, amount: 120 },
      ],
      { MSFT: { '2024-05-09': 100, '2024-05-10': 120 } },
      { '2024-05-09': 500, '2024-05-10': 500 }
    );

    expect(points[1]).toEqual({ time: '2024-05-10', portfolioValue: 120, indexValue: 100 });
  });
});
