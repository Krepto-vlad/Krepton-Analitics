import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import type { IChartApi, MouseEventParams, Time } from 'lightweight-charts';
import { useChartRangeSelection } from '../useChartRangeSelection';

const clicks: Array<(param: MouseEventParams<Time>) => void> = [];
const moves: Array<(param: MouseEventParams<Time>) => void> = [];

const chart = {
  subscribeClick: (handler: (param: MouseEventParams<Time>) => void) => {
    clicks.push(handler);
  },
  unsubscribeClick: jest.fn(),
  subscribeCrosshairMove: (handler: (param: MouseEventParams<Time>) => void) => {
    moves.push(handler);
  },
  unsubscribeCrosshairMove: jest.fn(),
  timeScale: () => ({
    subscribeVisibleLogicalRangeChange: jest.fn(),
    unsubscribeVisibleLogicalRangeChange: jest.fn(),
    timeToCoordinate: (time: string) => (time === '2024-12-12' ? 20 : 140),
    coordinateToTime: (x: number) => (x < 80 ? '2024-12-12' : '2025-01-18'),
  }),
} as unknown as IChartApi;

function Harness() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(chart);
  useChartRangeSelection(containerRef, chartRef, true, [
    {
      label: null,
      points: [
        { time: '2024-12-12', value: 100 },
        { time: '2025-01-18', value: 105 },
      ],
    },
  ]);
  return <div ref={containerRef} data-testid="chart-host" />;
}

describe('useChartRangeSelection', () => {
  beforeEach(() => {
    clicks.length = 0;
    moves.length = 0;
  });

  it('highlights the span between two clicks and shows the percent', () => {
    render(<Harness />);

    act(() => {
      clicks[0]?.({ time: '2024-12-12' } as MouseEventParams<Time>);
      moves[0]?.({ time: '2025-01-18' } as MouseEventParams<Time>);
    });

    expect(screen.getByText('+5.00%')).toBeInTheDocument();

    act(() => {
      clicks[0]?.({ time: '2025-01-18' } as MouseEventParams<Time>);
    });

    expect(screen.getByText('+5.00%')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute(
      'aria-label',
      'Up 5.00% from Dec 12, 2024 to Jan 18, 2025'
    );

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('+5.00%')).not.toBeInTheDocument();
  });

  it('measures the same span from two fingers', () => {
    render(<Harness />);
    const host = screen.getByTestId('chart-host');
    jest.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 200,
      bottom: 100,
      width: 200,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    act(() => {
      host.dispatchEvent(
        new TouchEvent('touchstart', {
          bubbles: true,
          cancelable: true,
          touches: [touchAt(30), touchAt(160)],
        })
      );
    });

    expect(screen.getByText('+5.00%')).toBeInTheDocument();
  });
});

function touchAt(clientX: number): Touch {
  return { clientX, clientY: 20 } as Touch;
}
