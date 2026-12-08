import {
  describeRange,
  formatRangePercent,
  nearestSample,
  orderRangeTimes,
  rangePercent,
} from '../chartRangeMath';

describe('chartRangeMath', () => {
  const points = [
    { time: '2024-12-12', value: 100 },
    { time: '2025-01-18', value: 105 },
  ];

  it('measures the percent from the earlier close to the later close', () => {
    expect(rangePercent(100, 105)).toBe(5);
    expect(rangePercent(100, 95)).toBe(-5);
    expect(rangePercent(0, 10)).toBeNull();
    expect(formatRangePercent(5)).toBe('+5.00%');
    expect(formatRangePercent(-5)).toBe('-5.00%');
  });

  it('snaps a click to the nearest sample and orders the ends by date', () => {
    expect(nearestSample(points, '2024-12-13')?.value).toBe(100);
    expect(orderRangeTimes('2025-01-18', '2024-12-12')).toEqual({
      start: '2024-12-12',
      end: '2025-01-18',
    });
  });

  it('describes the change from the first date to the second', () => {
    expect(describeRange([{ label: null, percent: 5 }], '2024-12-12', '2025-01-18')).toBe(
      'Up 5.00% from Dec 12, 2024 to Jan 18, 2025'
    );
  });
});
