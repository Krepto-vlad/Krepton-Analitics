export interface PortfolioPosition {
  id: string;
  ticker: string;
  companyName: string;
  shares: number;
  avgBuyPrice: number;
  entryDate: string | null;
  // Live quote. Missing quotes stay out of P&L until a positive price arrives.
  currentPrice: number;
  /** False while this holding has no positive live quote yet. */
  hasLiveQuote?: boolean;
  currency: string;
  sector: string | null;
  logoUrl: string | null;
  /** False for crypto, options, currencies, indexes, and futures. Missing means included. */
  includedInAnalysis?: boolean;
}

export interface PortfolioStats {
  totalValue: number;
  totalPnl: number;
  unrealizedPnl: number;
  realizedPnl: number;
  dayPnl: number;
  totalPnlPercent: number;
  dayPnlPercent: number;
  /** False while any analyzed holding is still waiting for a live quote. */
  quotesReady?: boolean;
}

export interface SectorAllocation {
  sector: string;
  percentage: number;
  color: string;
}

export interface NewsItem {
  id: string;
  tickers: string[];
  source: string;
  timeAgo: string;
  headline: string;
  url: string;
  publishedAt?: string;
}

export interface EquityDataPoint {
  time: string; // YYYY-MM-DD (lightweight-charts format)
  value: number;
  displayValue?: number;
  displayCurrency?: 'USD' | 'EUR';
}

export interface PortfolioTransaction {
  id: string;
  ticker: string;
  companyName: string;
  shares: number;
  pricePerShare: number;
  currency: string;
  transactionDate: string | null;
  transactionType: 'BUY' | 'SELL' | 'SPLIT';
  /** True when this sale is not covered by an earlier purchase of the same ticker. */
  lacksPurchase?: boolean;
  createdAt: string;
  displayCurrency?: 'USD' | 'EUR';
  displayPricePerShare?: number;
  displayTotalAmount?: number;
  displayFxRate?: number;
  displayFxRateDate?: string;
}

export interface InvestmentSummary {
  totalInvested: number;
  totalWithdrawn: number;
  displayCurrency?: 'USD' | 'EUR';
  displayTotalInvested?: number;
  displayTotalWithdrawn?: number;
}

export interface PortfolioHealthState {
  alignmentScore: number | null;
  strategyId: string | null;
  strategyName: string | null;
  deviations: PortfolioHealthDeviation[];
  isLoading: boolean;
  hasHydrated: boolean;
  error: string | null;
}

export interface PortfolioHealthDeviation {
  bucketId: string;
  label: string;
  color: string;
  currentPercent: number;
  targetPercent: number;
  deviationPercent: number;
  status: 'overweight' | 'underweight' | 'optimal';
}

export interface PortfolioState {
  positions: PortfolioPosition[];
  positionsTotal: number;
  positionsHasMore: boolean;
  isLoadingMorePositions: boolean;
  summaryPositions: PortfolioPosition[];
  investmentSummary: InvestmentSummary;
  transactions: PortfolioTransaction[];
  transactionsTotal: number;
  transactionsHasMore: boolean;
  isLoadingTransactions: boolean;
  isLoadingMoreTransactions: boolean;
  stats: PortfolioStats;
  sectorAllocations: SectorAllocation[];
  news: NewsItem[];
  isLoadingNews: boolean;
  newsError: string | null;
  hasHydratedNews: boolean;
  equityHistory: EquityDataPoint[];
  isLoadingEquityHistory: boolean;
  hasHydratedSummary: boolean;
  hasHydratedEquityHistory: boolean;
  portfolioHealth: PortfolioHealthState;
  isLoading: boolean;
  error: string | null;
}
