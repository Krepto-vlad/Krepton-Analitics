import { useEffect, useId, useState, type ReactElement } from 'react';
import { CircleHelp } from 'lucide-react';
import {
  DASHBOARD_MARKET_INDICES,
  INDEX_COMPARISON_ALL_PERIOD,
  INDEX_COMPARISON_ALL_PERIOD_LABEL,
  INDEX_COMPARISON_CHART_HEIGHT_PX,
  INDEX_COMPARISON_EMPTY_MESSAGE,
  INDEX_COMPARISON_CHANGE_HELP,
  INDEX_COMPARISON_CHANGE_HELP_LABEL,
  INDEX_COMPARISON_DIFFERENCE_HELP,
  INDEX_COMPARISON_DIFFERENCE_HELP_LABEL,
  INDEX_COMPARISON_INDEX_INVESTED_HELP,
  INDEX_COMPARISON_INDEX_INVESTED_HELP_LABEL,
  INDEX_COMPARISON_INDEX_INVESTED_PREFIX,
  INDEX_COMPARISON_INDEX_VALUE_HELP,
  INDEX_COMPARISON_INDEX_VALUE_HELP_LABEL,
  INDEX_COMPARISON_INVESTED_HELP,
  INDEX_COMPARISON_INVESTED_HELP_LABEL,
  INDEX_COMPARISON_RETURN_HELP,
  INDEX_COMPARISON_RETURN_HELP_LABEL,
  INDEX_COMPARISON_VALUE_HELP,
  INDEX_COMPARISON_VALUE_HELP_LABEL,
  INDEX_COMPARISON_ISO_DATE_LENGTH,
  INDEX_COMPARISON_LOADING_MESSAGE,
  INDEX_COMPARISON_MISSING_CELL,
  INDEX_COMPARISON_MONEY_CHANGE_LABEL,
  INDEX_COMPARISON_NOTE,
  INDEX_COMPARISON_PERCENT_FRACTION_DIGITS,
  INDEX_COMPARISON_PERCENT_POINT_SUFFIX,
  INDEX_COMPARISON_PERIOD_LENGTH_DAYS,
  INDEX_COMPARISON_PORTFOLIO_LABEL,
  INDEX_COMPARISON_RETURN_DIFFERENCE_LABEL,
  INDEX_COMPARISON_RETURN_WORD,
  INDEX_COMPARISON_SINCE_LABEL,
  INDEX_COMPARISON_STOCKS_INVESTED_LABEL,
  INDEX_COMPARISON_STOCKS_RETURN_LABEL,
  INDEX_COMPARISON_TITLE,
  INDEX_COMPARISON_UNAVAILABLE_MESSAGE,
  INDEX_COMPARISON_VALUE_TODAY_LABEL,
  INDEX_COMPARISON_WAITING_MESSAGE,
  INDEX_COMPARISON_ZERO_INVESTED,
  STOCK_PERIODS,
  type Currency,
  type StockChartPeriod,
} from '../../../constants';
import {
  fetchIndexComparison,
  type IndexComparison,
  type IndexComparisonPoint,
} from '../../../api/portfolioApi';
import { useIndexComparisonChart } from '../../../hooks/useIndexComparisonChart';
import { getRejectedMessage } from '../../../utils/apiError';
import { formatMoney } from '../../../utils/moneyDisplay';
import styles from './IndexComparisonCard.module.scss';

interface IndexComparisonCardProps {
  ticker: string;
  displayCurrency: Currency;
}

type CardState =
  | { status: 'loading' }
  | { status: 'ready'; data: IndexComparison }
  | { status: 'error'; message: string };

type ComparisonPeriod = StockChartPeriod | typeof INDEX_COMPARISON_ALL_PERIOD;

function filterComparisonPoints(
  points: IndexComparisonPoint[],
  period: ComparisonPeriod
): IndexComparisonPoint[] {
  if (period === INDEX_COMPARISON_ALL_PERIOD || points.length === 0) {
    return points;
  }

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - INDEX_COMPARISON_PERIOD_LENGTH_DAYS[period]);
  const cutoffDate = cutoff.toISOString().slice(0, INDEX_COMPARISON_ISO_DATE_LENGTH);
  return points.filter((point) => point.time >= cutoffDate);
}

function formatSinceDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1)));
}

function toneClassName(value: number): string {
  if (value > 0) {
    return styles.positive;
  }
  if (value < 0) {
    return styles.negative;
  }
  return '';
}

function formatSignedMoney(value: number, currency: Currency): string {
  const formatted = formatMoney(value, currency);
  return value > 0 ? `+${formatted}` : formatted;
}

function formatSignedPercent(value: number): string {
  const formatted = value.toFixed(INDEX_COMPARISON_PERCENT_FRACTION_DIGITS);
  return `${value > 0 ? '+' : ''}${formatted}%`;
}

function formatSignedPoints(value: number): string {
  const formatted = value.toFixed(INDEX_COMPARISON_PERCENT_FRACTION_DIGITS);
  return `${value > 0 ? '+' : ''}${formatted} ${INDEX_COMPARISON_PERCENT_POINT_SUFFIX}`;
}

function CellLabel({
  label,
  helpLabel,
  helpText,
  align = 'start',
}: {
  label: string;
  helpLabel: string;
  helpText: string;
  align?: 'start' | 'end';
}): ReactElement {
  const tooltipId = useId();

  return (
    <span className={styles.cellLabel}>
      <span>{label}</span>
      <span className={styles.helpAnchor}>
        <button
          type="button"
          className={styles.helpButton}
          aria-label={helpLabel}
          aria-describedby={tooltipId}
        >
          <CircleHelp size={12} />
        </button>
        <p
          id={tooltipId}
          role="tooltip"
          className={`${styles.helpText} ${align === 'end' ? styles.helpTextEnd : ''}`}
        >
          {helpText}
        </p>
      </span>
    </span>
  );
}

function returnPercent(today: number, invested: number): number | null {
  if (Math.abs(invested) < INDEX_COMPARISON_ZERO_INVESTED) {
    return null;
  }
  return ((today - invested) / invested) * 100;
}

function ComparisonTable({
  comparison,
  indexLabel,
  currency,
}: {
  comparison: IndexComparison;
  indexLabel: string;
  currency: Currency;
}) {
  const invested = comparison.invested ?? 0;
  const portfolioToday = comparison.portfolioValue ?? 0;
  const indexToday = comparison.indexValue ?? 0;
  const portfolioChange = portfolioToday - invested;
  const indexChange = indexToday - invested;
  const portfolioReturn = returnPercent(portfolioToday, invested);
  const indexReturn = returnPercent(indexToday, invested);
  const returnGap =
    portfolioReturn === null || indexReturn === null ? null : portfolioReturn - indexReturn;

  return (
    <div className={styles.tableWrap}>
      {comparison.firstPurchaseDate && (
        <p className={styles.since}>
          {INDEX_COMPARISON_SINCE_LABEL}{' '}
          <span>{formatSinceDate(comparison.firstPurchaseDate)}</span>
        </p>
      )}
      <table className={styles.table}>
        <tbody>
          <tr className={styles.stocks}>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_STOCKS_INVESTED_LABEL}
                  helpLabel={INDEX_COMPARISON_INVESTED_HELP_LABEL}
                  helpText={INDEX_COMPARISON_INVESTED_HELP}
                />
                <span className={styles.cellValue}>{formatMoney(invested, currency)}</span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_VALUE_TODAY_LABEL}
                  helpLabel={INDEX_COMPARISON_VALUE_HELP_LABEL}
                  helpText={INDEX_COMPARISON_VALUE_HELP}
                />
                <span className={styles.cellValue}>{formatMoney(portfolioToday, currency)}</span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_MONEY_CHANGE_LABEL}
                  helpLabel={INDEX_COMPARISON_CHANGE_HELP_LABEL}
                  helpText={INDEX_COMPARISON_CHANGE_HELP}
                  align="end"
                />
                <span className={`${styles.cellValue} ${toneClassName(portfolioChange)}`}>
                  {formatSignedMoney(portfolioChange, currency)}
                </span>
              </span>
            </td>
          </tr>
          <tr className={styles.index}>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={`${INDEX_COMPARISON_INDEX_INVESTED_PREFIX} ${indexLabel}`}
                  helpLabel={INDEX_COMPARISON_INDEX_INVESTED_HELP_LABEL}
                  helpText={INDEX_COMPARISON_INDEX_INVESTED_HELP}
                />
                <span className={styles.cellValue}>{formatMoney(invested, currency)}</span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_VALUE_TODAY_LABEL}
                  helpLabel={INDEX_COMPARISON_INDEX_VALUE_HELP_LABEL}
                  helpText={INDEX_COMPARISON_INDEX_VALUE_HELP}
                />
                <span className={styles.cellValue}>{formatMoney(indexToday, currency)}</span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_MONEY_CHANGE_LABEL}
                  helpLabel={INDEX_COMPARISON_CHANGE_HELP_LABEL}
                  helpText={INDEX_COMPARISON_CHANGE_HELP}
                  align="end"
                />
                <span className={`${styles.cellValue} ${toneClassName(indexChange)}`}>
                  {formatSignedMoney(indexChange, currency)}
                </span>
              </span>
            </td>
          </tr>
          <tr>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_STOCKS_RETURN_LABEL}
                  helpLabel={INDEX_COMPARISON_RETURN_HELP_LABEL}
                  helpText={INDEX_COMPARISON_RETURN_HELP}
                />
                <span
                  className={`${styles.cellValue} ${
                    portfolioReturn === null ? '' : toneClassName(portfolioReturn)
                  }`}
                >
                  {portfolioReturn === null
                    ? INDEX_COMPARISON_MISSING_CELL
                    : formatSignedPercent(portfolioReturn)}
                </span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={`${indexLabel} ${INDEX_COMPARISON_RETURN_WORD}`}
                  helpLabel={INDEX_COMPARISON_RETURN_HELP_LABEL}
                  helpText={INDEX_COMPARISON_RETURN_HELP}
                />
                <span
                  className={`${styles.cellValue} ${
                    indexReturn === null ? '' : toneClassName(indexReturn)
                  }`}
                >
                  {indexReturn === null
                    ? INDEX_COMPARISON_MISSING_CELL
                    : formatSignedPercent(indexReturn)}
                </span>
              </span>
            </td>
            <td>
              <span className={styles.cell}>
                <CellLabel
                  label={INDEX_COMPARISON_RETURN_DIFFERENCE_LABEL}
                  helpLabel={INDEX_COMPARISON_DIFFERENCE_HELP_LABEL}
                  helpText={INDEX_COMPARISON_DIFFERENCE_HELP}
                  align="end"
                />
                <span
                  className={`${styles.cellValue} ${
                    returnGap === null ? '' : toneClassName(returnGap)
                  }`}
                >
                  {returnGap === null
                    ? INDEX_COMPARISON_MISSING_CELL
                    : formatSignedPoints(returnGap)}
                </span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function ComparisonChart({
  points,
  currency,
  indexLabel,
}: {
  points: IndexComparisonPoint[];
  currency: Currency;
  indexLabel: string;
}) {
  const { containerRef } = useIndexComparisonChart(points, currency, indexLabel);
  return (
    <div
      ref={containerRef}
      className={styles.chart}
      style={{ height: INDEX_COMPARISON_CHART_HEIGHT_PX }}
    />
  );
}

export function IndexComparisonCard({ ticker, displayCurrency }: IndexComparisonCardProps) {
  const indexLabel =
    DASHBOARD_MARKET_INDICES.find((index) => index.ticker === ticker)?.label ?? ticker;
  const [state, setState] = useState<CardState>({ status: 'loading' });
  const [selectedPeriod, setSelectedPeriod] = useState<ComparisonPeriod>(
    INDEX_COMPARISON_ALL_PERIOD
  );

  useEffect(() => {
    let cancelled = false;

    void fetchIndexComparison(ticker, displayCurrency)
      .then((data) => {
        if (!cancelled) {
          setState({ status: 'ready', data });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            message: getRejectedMessage(error, INDEX_COMPARISON_UNAVAILABLE_MESSAGE),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [displayCurrency, ticker]);

  const comparison = state.status === 'ready' ? state.data : null;
  const visiblePoints = comparison ? filterComparisonPoints(comparison.points, selectedPeriod) : [];
  const latestIsReady =
    comparison !== null &&
    comparison.portfolioValue !== null &&
    comparison.indexValue !== null &&
    comparison.invested !== null;

  return (
    <section className={styles.card} aria-label={INDEX_COMPARISON_TITLE}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <h2 className={styles.title}>{INDEX_COMPARISON_TITLE}</h2>
          {comparison && comparison.points.length > 0 && (
            <div className={styles.legend}>
              <span className={styles.legendPortfolio}>{INDEX_COMPARISON_PORTFOLIO_LABEL}</span>
              <span className={styles.legendIndex}>{indexLabel}</span>
            </div>
          )}
        </div>
        {comparison && comparison.points.length > 0 && (
          <div className={styles.periods}>
            {STOCK_PERIODS.map((period) => (
              <button
                key={period.value}
                type="button"
                className={`${styles.periodButton} ${
                  selectedPeriod === period.value ? styles.activePeriod : ''
                }`}
                onClick={() => setSelectedPeriod(period.value)}
              >
                {period.label}
              </button>
            ))}
            <button
              type="button"
              className={`${styles.periodButton} ${
                selectedPeriod === INDEX_COMPARISON_ALL_PERIOD ? styles.activePeriod : ''
              }`}
              onClick={() => setSelectedPeriod(INDEX_COMPARISON_ALL_PERIOD)}
            >
              {INDEX_COMPARISON_ALL_PERIOD_LABEL}
            </button>
          </div>
        )}
      </div>

      {state.status === 'loading' && (
        <p className={styles.status} role="status">
          {INDEX_COMPARISON_LOADING_MESSAGE}
        </p>
      )}

      {state.status === 'error' && <p className={styles.status}>{state.message}</p>}

      {comparison && comparison.points.length === 0 && (
        <p className={styles.status}>
          {comparison.firstPurchaseDate
            ? INDEX_COMPARISON_WAITING_MESSAGE
            : INDEX_COMPARISON_EMPTY_MESSAGE}
        </p>
      )}

      {visiblePoints.length > 0 && (
        <ComparisonChart
          points={visiblePoints}
          currency={displayCurrency}
          indexLabel={indexLabel}
        />
      )}

      {latestIsReady && comparison && (
        <ComparisonTable
          comparison={comparison}
          indexLabel={indexLabel}
          currency={displayCurrency}
        />
      )}

      {comparison && comparison.points.length > 0 && (
        <p className={styles.note}>{INDEX_COMPARISON_NOTE}</p>
      )}
    </section>
  );
}
