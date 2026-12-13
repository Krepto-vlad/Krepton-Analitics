import {
  planSplitAdjustments,
  priceFactorToCurrentBasis,
  replayPlannedLedger,
} from '../../../services/splitBasis.js';

const reverseSplit = { date: '2025-03-24', numerator: 1, denominator: 10 };

describe('planSplitAdjustments', () => {
  it('prices a day before a 1-for-10 reverse split ten times higher', () => {
    expect(priceFactorToCurrentBasis('2025-03-23', [reverseSplit])).toBe(10);
    expect(priceFactorToCurrentBasis('2025-03-24', [reverseSplit])).toBe(1);
  });

  it('adds the missing reverse split when the purchase is still at the old price', () => {
    const buy = {
      date: '2022-06-01',
      type: 'BUY' as const,
      shares: 138.0705883,
      pricePerShare: 0.255,
    };
    const closes = new Map([['2022-06-01', 0.26]]);
    const plan = planSplitAdjustments([buy], [reverseSplit], closes);

    expect(plan.insert).toHaveLength(1);
    expect(plan.insert[0].shares).toBeCloseTo(-124.26352947, 4);
    expect(plan.adjustEquityCloses).toBe(true);
    expect(plan.adjustComparisonCloses).toBe(false);

    const state = replayPlannedLedger([buy], plan);
    expect(state?.shares).toBeCloseTo(13.80705883, 4);
    expect(state?.avgBuyPrice).toBeCloseTo(2.55, 2);
  });

  it('does not add a split when the purchase price is already the new one', () => {
    const buy = {
      date: '2022-06-01',
      type: 'BUY' as const,
      shares: 13.80705883,
      pricePerShare: 2.55,
    };
    const closes = new Map([['2022-06-01', 0.255]]);
    const plan = planSplitAdjustments([buy], [reverseSplit], closes);

    expect(plan.insert).toEqual([]);
    expect(plan.onCurrentBasis).toBe(true);
    expect(plan.adjustEquityCloses).toBe(true);
    expect(plan.adjustComparisonCloses).toBe(true);
  });

  it('does not invent shares when the lot was closed before the split', () => {
    const events = [
      { date: '2022-06-01', type: 'BUY' as const, shares: 138, pricePerShare: 0.255 },
      { date: '2023-04-01', type: 'SELL' as const, shares: 138, pricePerShare: 1 },
    ];
    const plan = planSplitAdjustments(events, [reverseSplit], new Map([['2022-06-01', 0.25]]));

    expect(plan.insert).toEqual([]);
  });
});
