import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ColorType, LineSeries, createChart } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, LineData, Time } from 'lightweight-charts';
import type { IndexComparisonPoint } from '../api/portfolioApi';
import {
  CHART_COLORS,
  INDEX_COMPARISON_CHART_HEIGHT_PX,
  INDEX_COMPARISON_INDEX_COLOR_FALLBACK,
  INDEX_COMPARISON_PORTFOLIO_COLOR_FALLBACK,
  INDEX_COMPARISON_PORTFOLIO_LABEL,
} from '../constants';
import { formatChartPrice } from './useEquityChart';
import { useAppSelector } from './useAppSelector';
import { useChartRangeSelection } from './useChartRangeSelection';

function readCssColor(variableName: string, fallback: string): string {
  if (typeof document === 'undefined') {
    return fallback;
  }

  const value = getComputedStyle(document.documentElement).getPropertyValue(variableName).trim();
  return value.length > 0 ? value : fallback;
}

function comparisonColors(): { text: string; grid: string; portfolio: string; index: string } {
  return {
    text: readCssColor('--color-foreground-muted', CHART_COLORS.TEXT),
    grid: readCssColor('--color-chart-grid', CHART_COLORS.GRID),
    portfolio: readCssColor('--color-warning', INDEX_COMPARISON_PORTFOLIO_COLOR_FALLBACK),
    index: readCssColor('--color-indigo', INDEX_COMPARISON_INDEX_COLOR_FALLBACK),
  };
}

function toLineData(
  points: IndexComparisonPoint[],
  key: 'portfolioValue' | 'indexValue'
): LineData<Time>[] {
  return points.map((point) => ({
    time: point.time as Time,
    value: key === 'portfolioValue' ? point.portfolioValue : point.indexValue,
  }));
}

export function useIndexComparisonChart(
  points: IndexComparisonPoint[],
  currency: string,
  indexLabel: string
): { containerRef: RefObject<HTMLDivElement | null> } {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const portfolioSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const indexSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const [isChartReady, setIsChartReady] = useState(false);
  const theme = useAppSelector((state) => state.ui.theme);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const colors = comparisonColors();
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight || INDEX_COMPARISON_CHART_HEIGHT_PX,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: colors.text,
        attributionLogo: false,
      },
      localization: { priceFormatter: (value: number) => formatChartPrice(value, currency) },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: colors.grid },
      },
      timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
      crosshair: { mode: 1 },
      handleScroll: false,
      handleScale: false,
    });

    const seriesOptions = {
      lineWidth: 2 as const,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
    };
    const portfolioSeries = chart.addSeries(LineSeries, {
      ...seriesOptions,
      color: colors.portfolio,
    });
    const indexSeries = chart.addSeries(LineSeries, {
      ...seriesOptions,
      color: colors.index,
    });

    chartRef.current = chart;
    portfolioSeriesRef.current = portfolioSeries;
    indexSeriesRef.current = indexSeries;
    setIsChartReady(true);

    const resizeObserver = new ResizeObserver(() => {
      const container = containerRef.current;
      const chartInstance = chartRef.current;
      if (!container || !chartInstance) {
        return;
      }

      const width = container.clientWidth;
      if (width <= 0) {
        return;
      }

      chartInstance.applyOptions({
        width,
        height: container.clientHeight || INDEX_COMPARISON_CHART_HEIGHT_PX,
      });
      // Keep the whole selected period in view. A narrower width otherwise
      // keeps the old bar spacing and shows only a slice of the line.
      chartInstance.timeScale().fitContent();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      portfolioSeriesRef.current = null;
      indexSeriesRef.current = null;
      setIsChartReady(false);
    };
    // Intentionally mount-only: currency and theme updates go through applyOptions below.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chart must not remount on currency
  }, []);

  useEffect(() => {
    if (!chartRef.current || !portfolioSeriesRef.current || !indexSeriesRef.current) {
      return;
    }

    const colors = comparisonColors();
    chartRef.current.applyOptions({
      localization: { priceFormatter: (value: number) => formatChartPrice(value, currency) },
      layout: { textColor: colors.text },
      grid: { horzLines: { color: colors.grid } },
    });
    portfolioSeriesRef.current.applyOptions({ color: colors.portfolio });
    indexSeriesRef.current.applyOptions({ color: colors.index });
  }, [currency, theme]);

  useEffect(() => {
    if (
      !isChartReady ||
      !chartRef.current ||
      !portfolioSeriesRef.current ||
      !indexSeriesRef.current
    ) {
      return;
    }

    portfolioSeriesRef.current.setData(toLineData(points, 'portfolioValue'));
    indexSeriesRef.current.setData(toLineData(points, 'indexValue'));
    chartRef.current.timeScale().fitContent();
  }, [points, isChartReady]);

  const rangeSeries = useMemo(
    () => [
      {
        label: INDEX_COMPARISON_PORTFOLIO_LABEL,
        points: points.map((point) => ({ time: point.time, value: point.portfolioValue })),
      },
      {
        label: indexLabel,
        points: points.map((point) => ({ time: point.time, value: point.indexValue })),
      },
    ],
    [indexLabel, points]
  );
  useChartRangeSelection(containerRef, chartRef, isChartReady, rangeSeries);

  return { containerRef };
}
