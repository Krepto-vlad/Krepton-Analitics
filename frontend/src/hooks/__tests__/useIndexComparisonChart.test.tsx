import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createTestStore } from '../../__tests__/renderWithProviders';
import { useIndexComparisonChart } from '../useIndexComparisonChart';

const fitContent = jest.fn();
const timeScale = {
  fitContent,
  subscribeVisibleLogicalRangeChange: jest.fn(),
  unsubscribeVisibleLogicalRangeChange: jest.fn(),
  timeToCoordinate: jest.fn(() => null),
  coordinateToTime: jest.fn(() => null),
};

jest.mock(
  'lightweight-charts',
  () => ({
    ColorType: { Solid: 'solid' },
    LineSeries: 'LineSeries',
    createChart: () => ({
      addSeries: () => ({
        applyOptions: jest.fn(),
        setData: jest.fn(),
      }),
      applyOptions: jest.fn(),
      timeScale: () => timeScale,
      remove: jest.fn(),
      subscribeClick: jest.fn(),
      unsubscribeClick: jest.fn(),
      subscribeCrosshairMove: jest.fn(),
      unsubscribeCrosshairMove: jest.fn(),
    }),
  }),
  { virtual: true }
);

const resizeObserverCallbacks: ResizeObserverCallback[] = [];

class ResizeObserverStub implements ResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeObserverCallbacks.push(callback);
  }

  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}
}

function ChartHarness() {
  const { containerRef } = useIndexComparisonChart(
    [
      { time: '2024-05-09', portfolioValue: 50, indexValue: 50 },
      { time: '2026-05-09', portfolioValue: 10000, indexValue: 7000 },
    ],
    'USD',
    'S&P 500'
  );

  return <div ref={containerRef} data-testid="comparison-chart" />;
}

describe('useIndexComparisonChart', () => {
  const originalResizeObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    fitContent.mockClear();
    resizeObserverCallbacks.length = 0;
    globalThis.ResizeObserver = ResizeObserverStub;
  });

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver;
  });

  it('fits the full series again after the chart container changes size', () => {
    render(
      <Provider store={createTestStore()}>
        <ChartHarness />
      </Provider>
    );

    const chart = screen.getByTestId('comparison-chart');
    Object.defineProperty(chart, 'clientWidth', { configurable: true, value: 320 });
    Object.defineProperty(chart, 'clientHeight', { configurable: true, value: 280 });
    const fitsAfterData = fitContent.mock.calls.length;
    expect(fitsAfterData).toBeGreaterThan(0);

    act(() => {
      for (const callback of resizeObserverCallbacks) {
        callback([], {} as ResizeObserver);
      }
    });

    expect(fitContent.mock.calls.length).toBeGreaterThan(fitsAfterData);
  });
});
