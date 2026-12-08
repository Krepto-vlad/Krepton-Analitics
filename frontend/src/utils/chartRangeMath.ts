import {
  CHART_RANGE_DOWN_WORD,
  CHART_RANGE_FROM_WORD,
  CHART_RANGE_MISSING_LABEL,
  CHART_RANGE_PERCENT_FRACTION_DIGITS,
  CHART_RANGE_TO_WORD,
  CHART_RANGE_UNCHANGED_WORD,
  CHART_RANGE_UP_WORD,
  CHART_RANGE_ZERO_BASE,
} from '../constants';

/** A chart time: a business day, a UTC timestamp in seconds, or a calendar object. */
export type ChartRangeTime = string | number | { year: number; month: number; day: number };

export interface ChartRangeSample {
  time: ChartRangeTime;
  value: number;
}

export interface ChartRangeSeries {
  /** Shown beside the percent when the chart has more than one line. */
  label: string | null;
  points: ChartRangeSample[];
}

export function timeKey(time: ChartRangeTime): number {
  if (typeof time === 'number') {
    return time;
  }
  if (typeof time === 'string') {
    const parsed = Date.parse(`${time.slice(0, 10)}T00:00:00Z`);
    return Number.isNaN(parsed) ? 0 : parsed / 1000;
  }
  return Date.UTC(time.year, time.month - 1, time.day) / 1000;
}

export function formatRangeTime(time: ChartRangeTime): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(timeKey(time) * 1000));
}

/** Closest sample. Points may be unsorted. */
export function nearestSample(
  points: readonly ChartRangeSample[],
  time: ChartRangeTime
): ChartRangeSample | null {
  if (points.length === 0) {
    return null;
  }

  const target = timeKey(time);
  let best = points[0];
  let bestDistance = Math.abs(timeKey(best.time) - target);
  for (const point of points) {
    const distance = Math.abs(timeKey(point.time) - target);
    if (distance < bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
}

export function rangePercent(startValue: number, endValue: number): number | null {
  if (!Number.isFinite(startValue) || !Number.isFinite(endValue)) {
    return null;
  }
  if (Math.abs(startValue) < CHART_RANGE_ZERO_BASE) {
    return null;
  }
  return ((endValue - startValue) / startValue) * 100;
}

export function formatRangePercent(value: number): string {
  const formatted = value.toFixed(CHART_RANGE_PERCENT_FRACTION_DIGITS);
  return `${value > 0 ? '+' : ''}${formatted}%`;
}

export function orderRangeTimes(
  first: ChartRangeTime,
  second: ChartRangeTime
): { start: ChartRangeTime; end: ChartRangeTime } {
  return timeKey(first) <= timeKey(second)
    ? { start: first, end: second }
    : { start: second, end: first };
}

function unsignedPercent(value: number): string {
  return `${Math.abs(value).toFixed(CHART_RANGE_PERCENT_FRACTION_DIGITS)}%`;
}

export function describeRangeChange(percent: number | null, label: string | null): string {
  if (percent === null) {
    return label ? `${label} ${CHART_RANGE_MISSING_LABEL}` : CHART_RANGE_MISSING_LABEL;
  }
  if (percent > 0) {
    const sentence = `${CHART_RANGE_UP_WORD} ${unsignedPercent(percent)}`;
    return label ? `${label} ${sentence}` : sentence;
  }
  if (percent < 0) {
    const sentence = `${CHART_RANGE_DOWN_WORD} ${unsignedPercent(percent)}`;
    return label ? `${label} ${sentence}` : sentence;
  }
  return label ? `${label} ${CHART_RANGE_UNCHANGED_WORD}` : CHART_RANGE_UNCHANGED_WORD;
}

export function describeRange(
  series: readonly { label: string | null; percent: number | null }[],
  start: ChartRangeTime,
  end: ChartRangeTime
): string {
  const changes = series.map((item) => describeRangeChange(item.percent, item.label)).join(', ');
  return `${changes} ${CHART_RANGE_FROM_WORD} ${formatRangeTime(start)} ${CHART_RANGE_TO_WORD} ${formatRangeTime(end)}`;
}
