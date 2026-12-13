import { TrendingUp } from 'lucide-react';
import { EQUITY_PERIODS, QUOTE_PENDING_PLACEHOLDER, type Currency } from '../../../../constants';
import {
  useEquityChart,
  formatChartPrice,
  type EquityPeriod,
} from '../../../../hooks/useEquityChart';
import type { EquityDataPoint } from '../../../../types/portfolio.types';
import styles from './PositionsPanel.module.scss';

interface MiniEquityChartProps {
  equityHistory: EquityDataPoint[];
  returnPct: number;
  currency: Currency;
  quotesReady?: boolean;
}

export function MiniEquityChart({
  equityHistory,
  returnPct,
  currency,
  quotesReady = true,
}: MiniEquityChartProps) {
  const { containerRef, selectedPeriod, setSelectedPeriod, currentValue } = useEquityChart(
    equityHistory,
    '1Y',
    currency
  );

  const isPositive = returnPct >= 0;

  return (
    <div className={styles.chartCard}>
      <div className={styles.chartCardHeader}>
        <div>
          <p className={styles.chartCardLabel}>
            <TrendingUp size={12} />
            PORTFOLIO VALUE OVER TIME
          </p>
          <p className={styles.chartCardValue}>{formatChartPrice(currentValue, currency)}</p>
        </div>
        <span
          className={`${styles.chartChangeBadge} ${quotesReady ? (isPositive ? styles.positive : styles.negative) : ''}`}
        >
          {quotesReady
            ? `${isPositive ? '+' : ''}${returnPct.toFixed(2)}%`
            : QUOTE_PENDING_PLACEHOLDER}
        </span>
      </div>

      <div className={styles.periodSelector}>
        {EQUITY_PERIODS.map((period) => (
          <button
            key={period.value}
            className={`${styles.periodButton} ${selectedPeriod === period.value ? styles.periodButtonActive : ''}`}
            onClick={() => setSelectedPeriod(period.value as EquityPeriod)}
          >
            {period.label}
          </button>
        ))}
      </div>

      <div ref={containerRef} className={styles.chartContainer} />
    </div>
  );
}
