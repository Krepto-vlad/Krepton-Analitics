import { useEffect, useRef, type RefObject } from 'react';
import type { IChartApi, MouseEventParams, Time } from 'lightweight-charts';
import {
  CHART_RANGE_FINGER_COUNT,
  CHART_RANGE_LABEL_EDGE_PX,
  CHART_RANGE_LABEL_TOP_PERCENT,
  CHART_RANGE_MIN_BAND_PX,
  CHART_RANGE_MISSING_LABEL,
  CHART_RANGE_TIME_AXIS_INSET_PX,
} from '../constants';
import {
  describeRange,
  formatRangePercent,
  nearestSample,
  orderRangeTimes,
  rangePercent,
  timeKey,
  type ChartRangeSeries,
  type ChartRangeTime,
} from '../utils/chartRangeMath';
import styles from './chartRangeSelection.module.scss';

type RangePhase = 'idle' | 'stretching' | 'locked';

interface RangeState {
  phase: RangePhase;
  startTime: ChartRangeTime | null;
  endTime: ChartRangeTime | null;
  suppressClick: boolean;
}

/**
 * Measures the percent change between two points on a chart.
 * A first click anchors the range and the highlight follows the crosshair until
 * the second click. Two fingers do the same thing in one gesture.
 */
export function useChartRangeSelection(
  containerRef: RefObject<HTMLDivElement | null>,
  chartRef: RefObject<IChartApi | null>,
  isReady: boolean,
  series: readonly ChartRangeSeries[]
): void {
  const seriesRef = useRef(series);
  const refreshRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const chartOrNull = chartRef.current;
    const containerOrNull = containerRef.current;
    if (!isReady || chartOrNull === null || containerOrNull === null) {
      return;
    }
    const chart: IChartApi = chartOrNull;
    const container: HTMLDivElement = containerOrNull;
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }

    const band = document.createElement('div');
    band.className = styles.band;
    band.hidden = true;
    const label = document.createElement('div');
    label.className = styles.label;
    label.setAttribute('role', 'status');
    container.append(band, label);

    const state: RangeState = {
      phase: 'idle',
      startTime: null,
      endTime: null,
      suppressClick: false,
    };
    let usedTwoFingers = false;

    function hide(): void {
      band.hidden = true;
      label.hidden = true;
      label.replaceChildren();
      label.removeAttribute('aria-label');
    }

    function render(): void {
      if (!state.startTime || !state.endTime || state.phase === 'idle') {
        hide();
        return;
      }

      const { start, end } = orderRangeTimes(state.startTime, state.endTime);
      if (timeKey(start) === timeKey(end)) {
        if (state.phase !== 'stretching') {
          hide();
          return;
        }
        const anchorX = chart.timeScale().timeToCoordinate(start as Time);
        if (anchorX === null) {
          hide();
          return;
        }
        placeBand(anchorX, CHART_RANGE_MIN_BAND_PX, 'flat');
        label.hidden = true;
        return;
      }

      const measured = seriesRef.current.map((item) => {
        const startSample = nearestSample(item.points, start);
        const endSample = nearestSample(item.points, end);
        return {
          label: item.label,
          percent: rangePercent(startSample?.value ?? Number.NaN, endSample?.value ?? Number.NaN),
        };
      });
      if (measured.length === 0) {
        hide();
        return;
      }

      const timeScale = chart.timeScale();
      const startX = timeScale.timeToCoordinate(start as Time);
      const endX = timeScale.timeToCoordinate(end as Time);
      if (startX === null || endX === null) {
        hide();
        return;
      }

      const left = Math.min(startX, endX);
      const width = Math.max(Math.abs(endX - startX), CHART_RANGE_MIN_BAND_PX);
      placeBand(left, width, selectionTone(measured.map((item) => item.percent)));

      label.hidden = false;
      label.replaceChildren();
      for (const item of measured) {
        const row = document.createElement('span');
        row.className = `${styles.row} ${toneClass(item.percent)}`;
        if (item.label) {
          const name = document.createElement('span');
          name.className = styles.name;
          name.textContent = item.label;
          row.append(name);
        }
        row.append(
          item.percent === null ? CHART_RANGE_MISSING_LABEL : formatRangePercent(item.percent)
        );
        label.append(row);
      }
      label.setAttribute('aria-label', describeRange(measured, start, end));

      const center = left + width / 2;
      const halfLabel = label.offsetWidth / 2;
      const minCenter = halfLabel + CHART_RANGE_LABEL_EDGE_PX;
      const maxCenter = Math.max(
        minCenter,
        container.clientWidth - halfLabel - CHART_RANGE_LABEL_EDGE_PX
      );
      label.style.left = `${Math.min(maxCenter, Math.max(minCenter, center))}px`;
      label.style.top = `${CHART_RANGE_LABEL_TOP_PERCENT}%`;
    }

    function placeBand(left: number, width: number, tone: string): void {
      band.hidden = false;
      band.dataset.tone = tone;
      band.style.top = '0';
      band.style.bottom = `${CHART_RANGE_TIME_AXIS_INSET_PX}px`;
      band.style.left = `${left}px`;
      band.style.width = `${width}px`;
    }

    function clear(): void {
      state.phase = 'idle';
      state.startTime = null;
      state.endTime = null;
      hide();
    }

    refreshRef.current = () => {
      if (state.phase === 'idle' || !state.startTime || !state.endTime) {
        return;
      }
      const stillVisible = seriesRef.current.every(
        (item) => containsTime(item, state.startTime) && containsTime(item, state.endTime)
      );
      if (!stillVisible) {
        clear();
        return;
      }
      render();
    };

    const onClick = (param: MouseEventParams<Time>): void => {
      if (state.suppressClick) {
        state.suppressClick = false;
        return;
      }
      if (param.time === undefined) {
        return;
      }
      if (state.phase === 'stretching') {
        state.phase = 'locked';
        state.endTime = param.time;
        if (state.startTime && timeKey(state.startTime) === timeKey(param.time)) {
          clear();
          return;
        }
        render();
        return;
      }
      state.phase = 'stretching';
      state.startTime = param.time;
      state.endTime = param.time;
      hide();
    };

    const onMove = (param: MouseEventParams<Time>): void => {
      if (state.phase !== 'stretching' || param.time === undefined) {
        return;
      }
      state.endTime = param.time;
      render();
    };

    const onVisibleRange = (): void => {
      render();
    };

    function touchTime(touch: Touch): ChartRangeTime | null {
      const rect = container.getBoundingClientRect();
      const time = chart.timeScale().coordinateToTime(touch.clientX - rect.left);
      return time === null ? null : (time as ChartRangeTime);
    }

    function onTouch(event: TouchEvent): void {
      if (event.touches.length < CHART_RANGE_FINGER_COUNT) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      usedTwoFingers = true;
      const start = touchTime(event.touches[0]);
      const end = touchTime(event.touches[1]);
      if (!start || !end) {
        return;
      }
      state.phase = 'locked';
      state.startTime = start;
      state.endTime = end;
      state.suppressClick = true;
      render();
    }

    function onTouchEnd(event: TouchEvent): void {
      if (event.touches.length > 0 || !usedTwoFingers) {
        return;
      }
      usedTwoFingers = false;
      state.suppressClick = true;
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        clear();
      }
    }

    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && !container.contains(event.target)) {
        clear();
      }
    }

    const timeScale = chart.timeScale();
    chart.subscribeClick(onClick);
    chart.subscribeCrosshairMove(onMove);
    timeScale.subscribeVisibleLogicalRangeChange(onVisibleRange);
    container.addEventListener('touchstart', onTouch, { capture: true, passive: false });
    container.addEventListener('touchmove', onTouch, { capture: true, passive: false });
    container.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);

    const resizeObserver = new ResizeObserver(() => {
      render();
    });
    resizeObserver.observe(container);

    return () => {
      refreshRef.current = () => undefined;
      chart.unsubscribeClick(onClick);
      chart.unsubscribeCrosshairMove(onMove);
      timeScale.unsubscribeVisibleLogicalRangeChange(onVisibleRange);
      container.removeEventListener('touchstart', onTouch, { capture: true });
      container.removeEventListener('touchmove', onTouch, { capture: true });
      container.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      resizeObserver.disconnect();
      band.remove();
      label.remove();
    };
  }, [chartRef, containerRef, isReady]);

  useEffect(() => {
    seriesRef.current = series;
    refreshRef.current();
  }, [series]);
}

function selectionTone(percents: readonly (number | null)[]): string {
  const known = percents.filter((value): value is number => value !== null && value !== 0);
  if (known.length === 0) {
    return 'flat';
  }
  if (known.every((value) => value > 0)) {
    return 'positive';
  }
  if (known.every((value) => value < 0)) {
    return 'negative';
  }
  return 'flat';
}

function toneClass(percent: number | null): string {
  if (percent === null || percent === 0) {
    return styles.flat;
  }
  return percent > 0 ? styles.positive : styles.negative;
}

function containsTime(series: ChartRangeSeries, time: ChartRangeTime | null): boolean {
  if (!time || series.points.length === 0) {
    return false;
  }
  const key = timeKey(time);
  let low = timeKey(series.points[0].time);
  let high = low;
  for (const point of series.points) {
    const pointKey = timeKey(point.time);
    low = Math.min(low, pointKey);
    high = Math.max(high, pointKey);
  }
  return key >= low && key <= high;
}
