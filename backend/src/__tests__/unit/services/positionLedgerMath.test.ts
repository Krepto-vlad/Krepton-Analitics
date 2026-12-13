import { replayPositionLedger } from '../../../services/positionLedgerMath.js';

describe('replayPositionLedger', () => {
  it('turns a 1-for-10 reverse split into fewer shares at a higher average', () => {
    const state = replayPositionLedger([
      { date: '2022-06-01', type: 'BUY', shares: 138.0705883, pricePerShare: 0.255 },
      { date: '2025-03-24', type: 'SPLIT', shares: -124.26352947, pricePerShare: 0 },
    ]);

    expect(state?.shares).toBeCloseTo(13.80705883, 5);
    expect(state?.avgBuyPrice).toBeCloseTo(2.55, 4);
    expect(state?.entryDate).toBe('2022-06-01');
  });

  it('doubles the shares and halves the average on a 2-for-1 split', () => {
    const state = replayPositionLedger([
      { date: '2024-01-02', type: 'BUY', shares: 4, pricePerShare: 100 },
      { date: '2024-06-01', type: 'SPLIT', shares: 4, pricePerShare: 0 },
    ]);

    expect(state).toEqual({ shares: 8, avgBuyPrice: 50, entryDate: '2024-01-02' });
  });

  it('ignores a split after the lot was sold', () => {
    const state = replayPositionLedger([
      { date: '2022-06-01', type: 'BUY', shares: 138, pricePerShare: 0.255 },
      { date: '2023-04-01', type: 'SELL', shares: 138, pricePerShare: 1 },
      { date: '2025-03-24', type: 'SPLIT', shares: -124, pricePerShare: 0 },
    ]);

    expect(state).toBeNull();
  });

  it('ignores a split whose share change is far larger than the open lot', () => {
    const state = replayPositionLedger([
      { date: '2022-06-01', type: 'BUY', shares: 13.80705883, pricePerShare: 2.55 },
      { date: '2025-03-24', type: 'SPLIT', shares: -124.26352947, pricePerShare: 0 },
    ]);

    expect(state?.shares).toBeCloseTo(13.80705883, 5);
    expect(state?.avgBuyPrice).toBeCloseTo(2.55, 4);
  });

  it('leaves split rows out when the statement is already on the new basis', () => {
    const state = replayPositionLedger(
      [
        { date: '2022-06-01', type: 'BUY', shares: 13.80705883, pricePerShare: 2.55 },
        { date: '2025-03-24', type: 'SPLIT', shares: -12.426, pricePerShare: 0 },
      ],
      ['2025-03-24']
    );

    expect(state?.shares).toBeCloseTo(13.80705883, 5);
  });
});
