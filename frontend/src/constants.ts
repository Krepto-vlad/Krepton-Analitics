export const API_BASE_URL = import.meta.env.VITE_API_URL as string;
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
/** Matches backend HEALTH_CHECK_PATH — used to pre-warm a scaled-to-zero API container. */
export const BACKEND_HEALTH_CHECK_PATH = '/health';

/** Clear the SPA session slightly before JWT exp so in-flight calls do not race 401. */
export const SESSION_EXPIRY_SKEW_MS = 2_000;
/** Keep in sync with backend JWT_COOKIE_MAX_AGE_MS. */
export const SESSION_TTL_MS = 15 * 60 * 1000;
/** Keep in sync with backend JWT_SLIDING_RENEW_REMAINING_MS. */
export const SESSION_RENEW_REMAINING_MS = SESSION_TTL_MS / 2;
export const SESSION_ACTIVITY_THROTTLE_MS = 30_000;
export const SESSION_ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
export const HTTP_UNAUTHORIZED_STATUS = 401;

export const PADDLE_CHECKOUT_COMPLETED_EVENT = 'checkout.completed';
export const PADDLE_CHECKOUT_CLOSED_EVENT = 'checkout.closed';
export const BILLING_CHECKOUT_STATUS_RETRY_ATTEMPTS = 4;
export const BILLING_CHECKOUT_STATUS_RETRY_MS = 1_500;

/** Axios 401 on these /api/auth paths is a failed login, not an expired session. */
export const PUBLIC_AUTH_API_PATH_MARKERS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/google',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
] as const;

/** 401 bodies that mean the HttpOnly JWT is missing/expired — not a failed step-up password. */
export const SESSION_EXPIRED_API_MESSAGES = [
  'Unauthorized',
  'Invalid or expired token',
  'User not found',
] as const;

export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  VERIFY_EMAIL: '/verify-email',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  PRICING: '/pricing',
  SECURITY: '/security',
  LEGAL: '/legal',
  LEGAL_DOCUMENT: '/legal/:documentId',
  PRIVACY: '/legal/privacy-policy',
  TERMS: '/legal/terms-of-service',
  DASHBOARD: '/dashboard',
  PORTFOLIO: '/portfolio',
  PROFILE: '/profile',
  SUBSCRIPTION: '/subscription',
  ADMIN: '/admin',
  REBALANCING: '/rebalancing',
  SCREENER: '/screener',
  BACKTESTING: '/backtesting',
  DIVIDENDS: '/dividends',
  NEWS: '/news',
  WATCHLIST: '/watchlist',
  TICKER: '/ticker/:ticker',
} as const;

/** Watchlist UI lives on Portfolio; `/watchlist` redirects here. */
export const PORTFOLIO_WATCHLIST_PATH = `${ROUTES.PORTFOLIO}?section=watchlist`;

/** Open positions list on the Portfolio page. */
export const PORTFOLIO_POSITIONS_PATH = `${ROUTES.PORTFOLIO}?section=positions`;

/** Statement importer + SnapTrade connect live on Portfolio. */
export const PORTFOLIO_IMPORTER_PATH = `${ROUTES.PORTFOLIO}?section=importer`;
export const BROKER_SYNC_RETURN_QUERY = 'brokerSync';
export const BROKER_SYNC_CONNECTED = 'connected';
export const IMPORT_PREVIEW_DUPLICATE_LABEL = 'Duplicate';

/** SnapTrade hosts square logos; no local downloads needed. */
const SNAPTRADE_BROKER_LOGO_BASE = 'https://passiv-brokerage-logos.s3.ca-central-1.amazonaws.com';

/** Keep slugs in sync with backend SNAPTRADE_CONNECTABLE_BROKERS. Revolut stays parser-only. */
export const SNAPTRADE_CONNECTABLE_BROKERS = [
  {
    id: 'TRADING212',
    label: 'Trading 212',
    logoUrl: `${SNAPTRADE_BROKER_LOGO_BASE}/trading212-logo-square.png`,
  },
  {
    id: 'DEGIRO',
    label: 'DEGIRO',
    logoUrl: `${SNAPTRADE_BROKER_LOGO_BASE}/degiro-logo-square.png`,
  },
  {
    id: 'ETORO',
    label: 'eToro',
    logoUrl: `${SNAPTRADE_BROKER_LOGO_BASE}/etoro-logo-square.png`,
  },
  {
    id: 'INTERACTIVEBROKERS',
    label: 'Interactive Brokers',
    logoUrl: `${SNAPTRADE_BROKER_LOGO_BASE}/interactive-brokers-logo-square.png`,
  },
] as const;
export type SnaptradeConnectableBrokerId = (typeof SNAPTRADE_CONNECTABLE_BROKERS)[number]['id'];

/** React Router splat — unknown paths render NotFoundPage. Not a navigable URL. */
export const ROUTE_CATCH_ALL_PATH = '*';

export function buildTickerDetailPath(ticker: string): string {
  return `/ticker/${encodeURIComponent(ticker.trim().toUpperCase())}`;
}

/** Keep in sync with backend TICKER_FORMAT_PATTERN. */
export const TICKER_FORMAT_PATTERN = /^[A-Z0-9.\-=^]{1,10}$/;

export const HTTP_STATUS_NOT_FOUND = 404;

export function formatTickerNotFoundMessage(ticker: string): string {
  return `No ticker named ${ticker.trim().toUpperCase()} was found.`;
}

/** React Router location.state flag: scroll landing page to #features after navigation. */
export const LANDING_SCROLL_TO_FEATURES_STATE = { scrollToFeatures: true } as const;

/** Accessible names for every async state: skeleton placeholders and spinners. */
export const LOADING_MESSAGES = {
  DEFAULT: 'Loading…',
  SESSION: 'Loading session…',
  PORTFOLIO_POSITIONS: 'Loading positions…',
  PORTFOLIO_HOLDINGS: 'Loading portfolio…',
  PORTFOLIO_EQUITY: 'Loading portfolio equity…',
  PORTFOLIO_ALIGNMENT: 'Loading strategy alignment…',
  PORTFOLIO_TRANSACTIONS: 'Loading transaction history…',
  PORTFOLIO_PURCHASES: 'Loading purchases…',
  PORTFOLIO_NEWS: 'Loading news for your holdings…',
  WATCHLIST: 'Loading watchlist…',
  DIVIDEND_CALENDAR: 'Loading dividend calendar…',
  REBALANCING_ANALYSIS: 'Loading rebalancing analysis…',
  STOCK_COMPARE: 'Loading comparison data…',
  MARKET_MOVERS: 'Loading market movers…',
  BACKTEST_CALCULATION: 'Calculating backtest…',
  TICKER_DETAILS: 'Loading ticker details…',
  TICKER_QUOTE: 'Loading quote…',
  TICKER_FUNDAMENTALS: 'Loading fundamentals…',
  TICKER_PRICE_HISTORY: 'Loading price history…',
  TICKER_NEWS: 'Loading news…',
  AI_QUOTA: 'Loading AI quota…',
  AI_NEWS_BRIEFING: 'Generating briefing…',
  AI_ALIGNMENT_EXPLANATION: 'Generating explanation…',
  AI_CHAT_REPLY: 'Generating reply…',
} as const;

/** Row/column counts drive skeleton structure; every size lives in SCSS. */
export const SKELETON_TABLE_ROW_COUNT = 6;
export const SKELETON_TABLE_COLUMN_COUNT = 5;
export const SKELETON_LIST_ITEM_COUNT = 5;
export const SKELETON_NEWS_ITEM_COUNT = 4;
export const SKELETON_CARD_COUNT = 3;
export const SKELETON_STAT_ROW_COUNT = 8;
export const SKELETON_MOVER_COLUMN_COUNT = 2;
export const SKELETON_MOVER_ROW_COUNT = 5;
export const SKELETON_COMPARE_COLUMN_COUNT = 3;

export const ERROR_BOUNDARY_TITLE = 'Something went wrong';
export const ERROR_BOUNDARY_RETRY_LABEL = 'Try again';
export const ERROR_BANNER_DISMISS_LABEL = 'Dismiss error';

export const NOT_FOUND_STATUS_DIGIT = '4';
export const NOT_FOUND_TITLE = 'OOPS! PAGE NOT FOUND';
export const NOT_FOUND_MESSAGE = "Sorry, the page you're looking for doesn't exist.";
export const NOT_FOUND_HOME_LABEL = 'Go to home';
export const NOT_FOUND_SMILEY_SRC = '/smile.svg';
export const NOT_FOUND_CODE_LABEL = '404';
export const CLIENT_ERROR_LOG_PREFIX = '[AppErrorBoundary]';

export const OUTSIDE_ANALYSIS_HOLDINGS_TITLE = 'Not included in portfolio analysis';
export const OUTSIDE_ANALYSIS_HOLDINGS_NOTE =
  'These holdings stay on your account and keep a price. They are left out of portfolio value, sector allocation, rebalancing, dividends, news, and AI analysis.';
export const OUTSIDE_ANALYSIS_ANALYZED_EMPTY =
  'No analyzed holdings yet. Instruments below stay stored and are left out of the portfolio totals.';

export const PORTFOLIO_DATA_DELETE_CONFIRMATION = 'DELETE';
export const ACCOUNT_DELETE_CONFIRMATION = 'DELETE ACCOUNT';

export const PORTFOLIO_EXPORT_FORMATS = ['xlsx', 'json'] as const;
export type PortfolioExportFormat = (typeof PORTFOLIO_EXPORT_FORMATS)[number];
export const DEFAULT_PORTFOLIO_EXPORT_FORMAT: PortfolioExportFormat = 'xlsx';

export const STOCK_PERIODS = [
  { label: '1W', value: '7d' },
  { label: '1M', value: '1mo' },
  { label: '3M', value: '3mo' },
  { label: '6M', value: '6mo' },
  { label: '1Y', value: '1y' },
  { label: '2Y', value: '2y' },
  { label: '5Y', value: '5y' },
] as const;

export type StockChartPeriod = (typeof STOCK_PERIODS)[number]['value'];

export const CHART_COLORS = {
  UP: '#26a69a',
  DOWN: '#f87171',
  BACKGROUND: '#111113',
  GRID: 'rgba(255,255,255,0.04)',
  TEXT: '#a8a8b3',
  BORDER: 'rgba(255,255,255,0.08)',
  TRADE_BUY: '#26a69a',
  TRADE_SELL: '#f87171',
} as const;

export const CHART_TRADE_MARKER_SIZE = 1.25;
export const CHART_TRADE_TOOLTIP_OFFSET_PX = 12;
export const CHART_TRADE_TOOLTIP_MIN_TOP_PX = 8;
/** Leaves the date axis uncovered by a measured range. */
export const CHART_RANGE_TIME_AXIS_INSET_PX = 26;
/** Places the percent chip in the upper half of the plot, clear of the date axis. */
export const CHART_RANGE_LABEL_TOP_PERCENT = 42;
export const CHART_RANGE_LABEL_EDGE_PX = 8;
export const CHART_RANGE_MIN_BAND_PX = 2;
export const CHART_RANGE_PERCENT_FRACTION_DIGITS = 2;
/** A starting price this close to zero has no meaningful percent change. */
export const CHART_RANGE_ZERO_BASE = 0.005;
export const CHART_RANGE_FINGER_COUNT = 2;
export const CHART_RANGE_MISSING_LABEL = '—';
export const CHART_RANGE_UP_WORD = 'Up';
export const CHART_RANGE_DOWN_WORD = 'Down';
export const CHART_RANGE_UNCHANGED_WORD = 'Unchanged';
export const CHART_RANGE_FROM_WORD = 'from';
export const CHART_RANGE_TO_WORD = 'to';

export const DEFAULT_TICKER = 'AAPL';
export const DEFAULT_PERIOD = '1y';
export const DEFAULT_INTERVAL = '1d';

/** Keep in sync with backend STOCK_HISTORY_CACHE_TTL_MS / STOCK_COMPARE_CACHE_TTL_MS. */
export const TICKER_HISTORY_CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
export const TICKER_FUNDAMENTALS_CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;
export const TICKER_QUOTE_CLIENT_CACHE_TTL_MS = 30_000;
/** Keep in sync with backend PORTFOLIO_NEWS_CACHE_TTL_MS. */
export const TICKER_NEWS_CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
export const TICKER_NEWS_INITIAL_VISIBLE = 6;
export const TICKER_NEWS_LOAD_MORE_STEP = 6;

/** Right-side AI chat drawer on the ticker detail page (shell only for now). */
export const TICKER_CHAT_DRAWER_DEFAULT_WIDTH_PX = 380;
export const TICKER_CHAT_DRAWER_MIN_WIDTH_PX = 280;
export const TICKER_CHAT_DRAWER_MAX_WIDTH_PX = 640;
/** Keep in sync with backend AI_TICKER_CHAT_* history/message limits. */
export const TICKER_CHAT_MAX_MESSAGE_CHARS = 1000;
export const TICKER_CHAT_MAX_HISTORY_MESSAGE_CHARS = 4000;
export const TICKER_CHAT_MAX_HISTORY_TOTAL_CHARS = 6000;
export const TICKER_CHAT_MAX_HISTORY_MESSAGES = 6;
/** Keep in sync with backend AI_TICKER_CHAT_DISCLAIMER. */
export const TICKER_CHAT_DISCLAIMER =
  'AI chat for informational purposes only. Not financial advice.';
export const TICKER_CHAT_PAGE_SUBJECT = 'this page';
export const TICKER_CHAT_PAGE_SUBTITLE = 'This page';
export const TICKER_CHAT_PAGE_PLACEHOLDER = 'Ask about this page…';
export const TICKER_CHAT_PAGE_MESSAGE_LABEL = 'Message about this page';
export const TICKER_CHAT_QUOTE_CHECKED_LABEL = 'Krepton quote';
export const TICKER_CHAT_FACT_CHECK_CORRECTED_LABEL = 'Numbers aligned to the Krepton quote';
export const TICKER_CHAT_WEB_SEARCH_LABEL = 'Web search';
export const GROUNDING_SOURCES_LABEL = 'Sources';
export const GROUNDING_MAX_SOURCES = 8;
export const GROUNDING_SEARCH_ENTRY_HTML_MAX_CHARS = 20_000;
export const TICKER_CHAT_INCLUDE_HOLDING_STORAGE_KEY = 'krepton_ticker_chat_include_holding_v1';
/** Previous app threads kept in this tab after New chat. Not sent to the API store. */
export const TICKER_CHAT_ARCHIVED_THREAD_LIMIT = 2;
/** Height of the price chart drawn inside an assistant message. */
export const TICKER_CHAT_INLINE_CHART_HEIGHT_PX = 180;
/** Keep in sync with backend AI_TICKER_CHAT_PERSONAL_SCREEN_KINDS. */
export const TICKER_CHAT_PERSONAL_SCREEN_KINDS = [
  'portfolio',
  'rebalancing',
  'watchlist',
  'dividends',
  'backtest',
] as const;
/** Browser-tab transcript. Cleared when the tab closes, on logout, or via New chat. Not sent to the API store. */
export const TICKER_CHAT_SESSION_STORAGE_KEY = 'krepton_ticker_chat_session_v1';
/** Fired when the page snapshot attached to chat changes. */
export const TICKER_CHAT_SCREEN_CONTEXT_EVENT = 'krepton-chat-screen-context';
export const TICKER_CHAT_SCREEN_COMPARE_KIND = 'compare';
export const TICKER_CHAT_SCREEN_REBALANCING_KIND = 'rebalancing';
export const TICKER_CHAT_SCREEN_MOVERS_KIND = 'movers';
export const TICKER_CHAT_SCREEN_BACKTEST_KIND = 'backtest';
export const TICKER_CHAT_SCREEN_DIVIDENDS_KIND = 'dividends';
export const TICKER_CHAT_SCREEN_TICKER_KIND = 'ticker';
export const TICKER_CHAT_SCREEN_PORTFOLIO_KIND = 'portfolio';
export const TICKER_CHAT_SCREEN_NEWS_KIND = 'news';
export const TICKER_CHAT_SCREEN_WATCHLIST_KIND = 'watchlist';
export const TICKER_CHAT_PAIR_KIND = 'pair';
export const TICKER_CHAT_PAIR_METRICS_TOPIC = 'metrics' as const;
export const TICKER_CHAT_PAIR_RETURNS_TOPIC = 'returns' as const;
export const TICKER_CHAT_PAIR_PATHS_TOPIC = 'paths' as const;
export const TICKER_CHAT_PAIR_METRICS_LABEL = 'Compare the metrics';
export const TICKER_CHAT_PAIR_RETURNS_LABEL = 'Compare the {period} moves';
export const TICKER_CHAT_PAIR_PATHS_LABEL = 'Describe the {period} paths';
export const TICKER_CHAT_PAIR_METRICS_MESSAGE =
  'Compare {other} and {ticker} on valuation, revenue growth, and profit margin.';
export const TICKER_CHAT_PAIR_RETURNS_MESSAGE =
  'Compare the {period} price moves of {other} and {ticker}.';
export const TICKER_CHAT_PAIR_PATHS_MESSAGE =
  'Describe the {period} price paths of {other} and {ticker}, including the price structure in Wyckoff terms.';
/** Pages that attach their own snapshot. Every other app page drops the previous one. */
export const TICKER_CHAT_SCREEN_ROUTES = [
  ROUTES.DASHBOARD,
  ROUTES.PORTFOLIO,
  ROUTES.REBALANCING,
  ROUTES.SCREENER,
  ROUTES.BACKTESTING,
  ROUTES.DIVIDENDS,
  ROUTES.NEWS,
  ROUTES.TICKER,
] as const;
export const TICKER_CHAT_SCREEN_HEADLINE_MAX_CHARS = 180;
export const TICKER_CHAT_SCREEN_MAX_ROWS = 12;
export const TICKER_CHAT_COMPARE_BAR_METRIC_KEYS = [
  'peRatio',
  'revenueGrowth',
  'profitMargin',
] as const;
export const TICKER_CHAT_COMPARE_BAR_UNITS = ['multiple', 'percent'] as const;
export const TICKER_CHAT_DISPLAY_BLOCK_MAX_TITLE_CHARS = 80;
/** A ticker chart card has one company. A comparison card has more. */
export const TICKER_CHAT_COMPARE_BAR_MIN_ROWS = 1;
/** Kept in the model prompt only. Never shown in the chat thread. */
export const TICKER_CHAT_MODEL_ONLY_SENTENCE = 'Do not recommend a trade.';
export const TICKER_CHAT_SCREEN_EXPLAIN_MESSAGE =
  'Explain the comparison on screen. Describe how these companies differ.';
export const TICKER_CHAT_SCREEN_DIFFERENCES_MESSAGE =
  'How do valuation, revenue growth, and profit margin differ for the companies on screen?';
export const TICKER_CHAT_SCREEN_REBALANCING_EXPLAIN_MESSAGE =
  'Explain how this portfolio differs from the selected target mix. Describe the drift.';
export const TICKER_CHAT_SCREEN_REBALANCING_NEAREST_MESSAGE =
  'Which sleeves are nearest the selected target, and which are furthest?';
export const TICKER_CHAT_SCREEN_MOVERS_EXPLAIN_MESSAGE = "Explain today's top gainers and losers.";
export const TICKER_CHAT_SCREEN_MOVERS_STANDOUT_MESSAGE =
  'What stands out among the gainers and losers on screen?';
export const TICKER_CHAT_SCREEN_BACKTEST_EXPLAIN_MESSAGE =
  'Explain this backtest. Describe the result and how the holdings contributed.';
export const TICKER_CHAT_SCREEN_BACKTEST_BENCHMARK_MESSAGE =
  'How did this backtest compare with the S&P 500?';
export const TICKER_CHAT_SCREEN_DIVIDENDS_EXPLAIN_MESSAGE =
  'Explain the dividend calendar on screen. Describe the projected income.';
export const TICKER_CHAT_SCREEN_DIVIDENDS_MONTHS_MESSAGE =
  'Which months show the largest payouts on screen?';
export const TICKER_CHAT_SCREEN_TICKER_EXPLAIN_MESSAGE =
  'Explain the price chart period on screen. Describe the move.';
export const TICKER_CHAT_SCREEN_TICKER_FUNDAMENTALS_MESSAGE =
  'What do the valuation, revenue growth, and profit margin on screen say about this company?';
export const TICKER_CHAT_SCREEN_PORTFOLIO_EXPLAIN_MESSAGE =
  'Explain the portfolio weights on screen. Describe how the value is spread.';
export const TICKER_CHAT_SCREEN_PORTFOLIO_LARGEST_MESSAGE =
  'Which holdings are the largest share of this portfolio?';
export const TICKER_CHAT_SCREEN_NEWS_EXPLAIN_MESSAGE =
  'Explain the headlines on screen. Say which holdings they mention.';
export const TICKER_CHAT_SCREEN_NEWS_MENTIONS_MESSAGE =
  'Which headlines mention more than one holding?';
export const TICKER_CHAT_SCREEN_WATCHLIST_EXPLAIN_MESSAGE =
  'Explain the watchlist on screen. Describe the day moves.';
export const TICKER_CHAT_SCREEN_WATCHLIST_MOVED_MESSAGE =
  'Which names on the watchlist moved the most today?';
export const TICKER_CHAT_SESSION_MAX_TICKERS = 8;
export const TICKER_CHAT_SESSION_MAX_MESSAGES = 40;
export const TICKER_CHAT_SESSION_MAX_MESSAGE_CHARS = 8000;
export const TICKER_CHAT_SESSION_MAX_MESSAGE_ID_CHARS = 80;
export const TICKER_CHAT_SESSION_MAX_COMPANY_NAME_CHARS = 120;
export const TICKER_CHAT_INCLUDE_HOLDING_LABEL = 'Share my portfolio data with this chat';
export const TICKER_CHAT_INCLUDE_HOLDING_TOOLTIP =
  'Sends positions, weights, dividends, watchlist, and backtest inputs with the question. Public quotes stay available when this is off. On by default. No email or account numbers are sent.';
export const TICKER_CHAT_PERSONAL_DATA_DISABLED_HINT =
  'Portfolio sharing is off in Profile. This chat uses public market data only.';
export const TICKER_CHAT_PREVIOUS_CHAT_LABEL = 'Previous chat';
export const TICKER_CHAT_DISMISS_SCREEN_SUGGESTIONS_LABEL = 'Hide screen suggestions';
export const TICKER_CHAT_HIDE_COMPOSER_LABEL = 'Hide message box';
export const TICKER_CHAT_SHOW_COMPOSER_LABEL = 'Show message box';
export const TICKER_CHAT_COMPOSER_COLLAPSED_HINT = 'Write a message';
export const PROFILE_AI_PERSONAL_DATA_TITLE = 'Send my data to AI chat';
export const PROFILE_AI_PERSONAL_DATA_HINT =
  'On by default. Turn this off to stop the chat from receiving your portfolio, positions, watchlist, dividends, and backtest inputs. The chat checkbox is disabled and the chat uses public market data only.';
export const PROFILE_AI_PERSONAL_DATA_ERROR =
  'Unable to update the AI data setting. Please try again.';
/**
 * Suggestion chips above the chat thread. `{ticker}` is replaced at render time.
 * Keep exactly 8 for a balanced marquee loop.
 */
export const TICKER_CHAT_SUGGESTION_PROMPTS = [
  'What moved {ticker} today?',
  'Summarize key risks for {ticker}',
  'How is my position in {ticker} doing?',
  'Explain the latest price move for {ticker}',
  'What catalysts should I watch for {ticker}?',
  'How does valuation look for {ticker} right now?',
  'What could go wrong with {ticker}?',
  'Give a neutral overview of {ticker}',
] as const;
/** Suggestion marquee loop duration; keep in sync with TickerChatDrawer.module.scss. */
export const TICKER_CHAT_SUGGESTIONS_MARQUEE_DURATION_SEC = 45;
/** Desktop app header height. Phone layout uses the CSS variables below. */
export const APP_SHELL_HEADER_HEIGHT_PX = 60;
export const APP_SHELL_ELEMENT_ATTRIBUTE = 'data-app-shell';
export const APP_SHELL_HEADER_HEIGHT_VARIABLE = '--app-header-height';
export const APP_SHELL_BOTTOM_INSET_VARIABLE = '--app-bottom-inset';
export const CHAT_DRAWER_INSET_VARIABLE = '--chat-drawer-inset';
export const CHAT_DRAWER_RESIZING_ATTRIBUTE = 'data-chat-resizing';

/** Yahoo marketState → UI labels (exchange hours already baked into Yahoo's state). */
export const STOCK_MARKET_SESSION_LABELS = {
  PRE: 'Premarket',
  PREPRE: 'Premarket',
  REGULAR: 'Open',
  POST: 'After hours',
  POSTPOST: 'After hours',
  CLOSED: 'Closed',
  AT_CLOSE: 'At close',
  UNKNOWN: 'Market',
} as const;

export const STOCK_MARKET_SESSION_TOOLTIP_STATUS = {
  PRE: 'Premarket trading is active.',
  REGULAR: 'Regular session is open.',
  POST: 'After-hours trading is active.',
  CLOSED: 'Regular session is closed.',
  UNKNOWN: 'Market session could not be determined.',
} as const;

export const STOCK_MARKET_SESSION_TIME_PREFIX = {
  EXCHANGE: 'Exchange time',
  LOCAL: 'Your time',
} as const;

/** Shown only when the listing maps to US Eastern time — not a live tape clock. */
export const STOCK_MARKET_SESSION_US_HOURS_HINT = {
  PRE: 'Typical premarket: 4:00 AM–9:30 AM ET.',
  REGULAR: 'Typical regular hours: 9:30 AM–4:00 PM ET.',
  POST: 'Typical after hours: 4:00 PM–8:00 PM ET.',
  CLOSED: 'Typical regular hours: 9:30 AM–4:00 PM ET.',
  UNKNOWN: null,
} as const;

export const STOCK_US_EASTERN_TIME_ZONE = 'America/New_York';

/** Yahoo exchange codes / full names → IANA zone. Unknown listings fall back to local time. */
export const STOCK_EXCHANGE_TIME_ZONES: Record<string, string> = {
  NASDAQGS: STOCK_US_EASTERN_TIME_ZONE,
  NASDAQGM: STOCK_US_EASTERN_TIME_ZONE,
  NASDAQCM: STOCK_US_EASTERN_TIME_ZONE,
  NASDAQ: STOCK_US_EASTERN_TIME_ZONE,
  NMS: STOCK_US_EASTERN_TIME_ZONE,
  NGSM: STOCK_US_EASTERN_TIME_ZONE,
  NGM: STOCK_US_EASTERN_TIME_ZONE,
  NCM: STOCK_US_EASTERN_TIME_ZONE,
  NYSE: STOCK_US_EASTERN_TIME_ZONE,
  NYQ: STOCK_US_EASTERN_TIME_ZONE,
  NYSEARCA: STOCK_US_EASTERN_TIME_ZONE,
  PCX: STOCK_US_EASTERN_TIME_ZONE,
  NYSEAMERICAN: STOCK_US_EASTERN_TIME_ZONE,
  ASE: STOCK_US_EASTERN_TIME_ZONE,
  AMEX: STOCK_US_EASTERN_TIME_ZONE,
  BATS: STOCK_US_EASTERN_TIME_ZONE,
  BTS: STOCK_US_EASTERN_TIME_ZONE,
  CBOEBZX: STOCK_US_EASTERN_TIME_ZONE,
  LONDON: 'Europe/London',
  LSE: 'Europe/London',
  XLON: 'Europe/London',
  XETRA: 'Europe/Berlin',
  GER: 'Europe/Berlin',
  FRANKFURT: 'Europe/Berlin',
  FRA: 'Europe/Berlin',
  PARIS: 'Europe/Paris',
  PAR: 'Europe/Paris',
  AMSTERDAM: 'Europe/Amsterdam',
  AMS: 'Europe/Amsterdam',
  TORONTO: 'America/Toronto',
  TOR: 'America/Toronto',
  TSE: 'America/Toronto',
  TOKYO: 'Asia/Tokyo',
  TYO: 'Asia/Tokyo',
  JPX: 'Asia/Tokyo',
  HONGKONG: 'Asia/Hong_Kong',
  HKSE: 'Asia/Hong_Kong',
  HKG: 'Asia/Hong_Kong',
  ASX: 'Australia/Sydney',
};

export const WS_RECONNECT_DELAY_MS = 3000;

// Scope-gated on the frontend: polling runs only while the matching view is mounted.
// Also pauses while document.hidden (see usePageVisibility in polling hooks).
// See livePollingSlice + useLivePollingScope.

// Keep in sync with backend YAHOO_QUOTE_CACHE_TTL_MS (30s).
export const WATCHLIST_CLIENT_POLL_INTERVAL_MS = 30_000;
export const HOLDINGS_CLIENT_POLL_INTERVAL_MS = 30_000;

// Leader tab heartbeat — only one browser tab polls per user session.
export const TAB_LEADER_HEARTBEAT_MS = 2_000;
export const TAB_LEADER_TTL_MS = 5_000;

export const TICKER_CACHE_TTL_MS = 60 * 60 * 1000;

export const CURRENCY_OPTIONS = ['USD', 'EUR'] as const;
export type Currency = (typeof CURRENCY_OPTIONS)[number];

export const HOLDINGS_PAGE_SIZE = 10;
export const TRANSACTIONS_PAGE_SIZE = 5;

// Reserved table heights while filtering (matches panel row metrics).
export const HOLDINGS_TABLE_HEADER_HEIGHT_PX = 44;
export const HOLDINGS_TABLE_ROW_HEIGHT_PX = 58;
export const WATCHLIST_TABLE_HEADER_HEIGHT_PX = 44;
export const WATCHLIST_TABLE_ROW_HEIGHT_PX = 52;

export const EQUITY_PERIODS = [
  { label: '1W', value: '1W' },
  { label: '1M', value: '1M' },
  { label: '3M', value: '3M' },
  { label: '6M', value: '6M' },
  { label: '1Y', value: '1Y' },
  { label: 'ALL', value: 'ALL' },
] as const;

export const PORTFOLIO_ALIGNMENT_OPTIMAL_THRESHOLD = 85;
export const PORTFOLIO_ALIGNMENT_MODERATE_THRESHOLD = 60;

export const DASHBOARD_NEWS_INITIAL_VISIBLE = 6;
export const DASHBOARD_NEWS_LOAD_MORE_STEP = 6;
/** Locked dashboard panel height so load does not push sibling rows (CLS). */
export const DASHBOARD_PANEL_HEIGHT_PX = 520;
/** Arrow in the bottom-right corner of a dashboard card that opens the related page. */
export const DASHBOARD_CARD_LINK_ICON_SIZE_PX = 16;
/**
 * Wait before a card click navigates, so a double or triple click can select a word
 * or line without leaving the page.
 */
export const DASHBOARD_CARD_NAVIGATION_DELAY_MS = 250;
/** Phones and small tablets: cards keep only the corner arrow, so taps cannot open a page by accident. Matches `mobile` in `_mixins.scss`. */
export const DASHBOARD_CARD_MOBILE_VIEWPORT_QUERY = '(max-width: 767px)';
/** A row inside a card that opens its own page instead of the card's page. */
export const DASHBOARD_ROW_NAVIGATION_ATTRIBUTE = 'data-row-navigation-path';
/** Marks the corner arrow so the card can highlight it while the card is hovered. */
export const DASHBOARD_CARD_ARROW_ATTRIBUTE = 'data-card-arrow';
/** Parts of a card that keep their own behaviour and never trigger card navigation. */
export const DASHBOARD_CARD_NAVIGATION_IGNORE_ATTRIBUTE = 'data-card-navigation-ignore';
export const DASHBOARD_CARD_NAVIGATION_IGNORE_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'canvas',
  `[${DASHBOARD_CARD_NAVIGATION_IGNORE_ATTRIBUTE}]`,
].join(',');
// ─── Dashboard market indices ──────────────────────────────────────────────────
/** Most followed US benchmarks, shown for reference only (they never count as holdings). */
export const DASHBOARD_MARKET_INDICES = [
  { ticker: '^GSPC', label: 'S&P 500' },
  { ticker: '^IXIC', label: 'Nasdaq Composite' },
  { ticker: '^DJI', label: 'Dow Jones' },
  { ticker: '^RUT', label: 'Russell 2000' },
] as const;
export const SPLIT_AMOUNT_PLACEHOLDER = '—';
/** Shown for price and P&L until a live quote arrives. Cost must not stand in for the price. */
export const QUOTE_PENDING_PLACEHOLDER = '—';
export const PORTFOLIO_TOTAL_RETURN_HELP_LABEL = 'How total return is calculated';
export const PORTFOLIO_TOTAL_RETURN_HELP =
  'Current value of the shares you still hold, plus cash from sales, minus the cost of every buy. Closed trades are included.';
export const PORTFOLIO_UNREALIZED_PNL_HELP_LABEL = 'How unrealized P&L is calculated';
export const PORTFOLIO_UNREALIZED_PNL_HELP =
  'Gain or loss on the shares you still hold: current value minus their average cost. Closed trades are not included.';
export const PORTFOLIO_OPEN_RETURN_HELP_LABEL = 'How total return percent is calculated';
export const PORTFOLIO_OPEN_RETURN_HELP =
  'Percent gain on the shares you still hold: unrealized P&L divided by their cost. Closed trades stay out of this percentage.';
export const UNMATCHED_SALE_MARK = '?';
export const UNMATCHED_SALE_TOOLTIP =
  'No purchase of this ticker is recorded before this sale. It stays in the history. The comparison only removes shares it still holds.';
export const INDEX_COMPARISON_TITLE = 'Same money, same days';
export const INDEX_COMPARISON_PORTFOLIO_LABEL = 'Your stocks';
export const INDEX_COMPARISON_SINCE_LABEL = 'Since';
export const INDEX_COMPARISON_STOCKS_INVESTED_LABEL = 'Invested in your stocks';
export const INDEX_COMPARISON_INDEX_INVESTED_PREFIX = 'Invested in the';
export const INDEX_COMPARISON_VALUE_TODAY_LABEL = 'Value today';
export const INDEX_COMPARISON_MONEY_CHANGE_LABEL = 'Change';
export const INDEX_COMPARISON_STOCKS_RETURN_LABEL = 'Your stocks return';
export const INDEX_COMPARISON_RETURN_WORD = 'return';
export const INDEX_COMPARISON_RETURN_DIFFERENCE_LABEL = 'Difference';
export const INDEX_COMPARISON_INVESTED_HELP_LABEL = 'How invested cash is counted';
export const INDEX_COMPARISON_INVESTED_HELP =
  'Money added from outside. A buy paid with cash from an earlier stock sale is not counted again.';
export const INDEX_COMPARISON_VALUE_HELP_LABEL = 'How value today is counted';
export const INDEX_COMPARISON_VALUE_HELP =
  'Shares the line still holds, priced at the latest close, plus sale proceeds not yet spent on another stock. This is not the market value or the unrealized P&L on the portfolio page.';
export const INDEX_COMPARISON_CHANGE_HELP_LABEL = 'How the change is counted';
export const INDEX_COMPARISON_CHANGE_HELP =
  'Value today minus the outside money. Profit already taken on sales stays in this number.';
export const INDEX_COMPARISON_RETURN_HELP_LABEL = 'How this return is counted';
export const INDEX_COMPARISON_RETURN_HELP =
  'The change divided by the outside money. This is not the percent gain on the shares you still hold.';
export const INDEX_COMPARISON_INDEX_INVESTED_HELP_LABEL = 'How the index investment is counted';
export const INDEX_COMPARISON_INDEX_INVESTED_HELP =
  'The same outside money, placed in this index on the days you bought stocks. Sale proceeds are reused the same way.';
export const INDEX_COMPARISON_INDEX_VALUE_HELP_LABEL = 'How the index value is counted';
export const INDEX_COMPARISON_INDEX_VALUE_HELP =
  'What that same cash is worth in this index today.';
export const INDEX_COMPARISON_DIFFERENCE_HELP_LABEL = 'How the difference is counted';
export const INDEX_COMPARISON_DIFFERENCE_HELP =
  'Your stocks return minus the index return, in percentage points.';
export const INDEX_COMPARISON_PERCENT_POINT_SUFFIX = 'pp';
export const INDEX_COMPARISON_MISSING_CELL = '—';
/** Invested cash this small has no meaningful return. */
export const INDEX_COMPARISON_ZERO_INVESTED = 0.005;
export const INDEX_COMPARISON_EMPTY_MESSAGE =
  'Add a stock purchase with a date to compare your stocks with this index.';
export const INDEX_COMPARISON_WAITING_MESSAGE =
  'Not enough market sessions yet to draw this comparison.';
export const INDEX_COMPARISON_LOADING_MESSAGE = 'Loading comparison.';
export const INDEX_COMPARISON_UNAVAILABLE_MESSAGE =
  'Index comparison is unavailable right now. Please try again.';
export const INDEX_COMPARISON_NOTE =
  'Both lines use stock trades only and start on your first stock purchase. A later buy uses new money, or cash from an earlier stock sale. ETFs, funds, crypto, and futures stay out. Not financial advice.';
export const INDEX_COMPARISON_CHART_HEIGHT_PX = 280;
export const INDEX_COMPARISON_PERCENT_FRACTION_DIGITS = 2;
export const INDEX_COMPARISON_ISO_DATE_LENGTH = 10;
export const INDEX_COMPARISON_ALL_PERIOD = 'all';
export const INDEX_COMPARISON_ALL_PERIOD_LABEL = 'All';
/** Same windows as the price chart, counted back from today. */
export const INDEX_COMPARISON_PERIOD_LENGTH_DAYS = {
  '7d': 7,
  '1mo': 30,
  '3mo': 90,
  '6mo': 180,
  '1y': 365,
  '2y': 730,
  '5y': 1825,
} as const satisfies Record<StockChartPeriod, number>;
export const INDEX_COMPARISON_PORTFOLIO_COLOR_FALLBACK = '#f59e0b';
export const INDEX_COMPARISON_INDEX_COLOR_FALLBACK = '#818cf8';
export const DASHBOARD_INDEX_HISTORY_PERIOD = '1mo';
export const DASHBOARD_INDEX_HISTORY_INTERVAL = '1d';
export const DASHBOARD_INDEX_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
export const DASHBOARD_INDEX_LEVEL_FRACTION_DIGITS = 2;
export const DASHBOARD_INDEX_CHART_COLOR_FALLBACKS = { up: '#2dd4bf', down: '#f87171' } as const;
export const DASHBOARD_INDEX_SETTINGS_ICON_SIZE_PX = 16;
/** Legacy key: hidden tickers only. Migrated into the layout preference on first read. */
export const DASHBOARD_HIDDEN_INDICES_STORAGE_KEY = 'krepton_dashboard_hidden_indices_v1';
/** Visible index order for this browser. Survives refresh and re-login on the same device. */
export const DASHBOARD_MARKET_INDICES_LAYOUT_STORAGE_KEY =
  'krepton_dashboard_market_indices_layout_v2';
export const DASHBOARD_INDEX_UNAVAILABLE_MESSAGE = 'Index data is unavailable right now.';
export const DASHBOARD_INDEX_ACCESSIBLE_LABEL_PREFIX = 'Open';
export const DASHBOARD_INDEX_EDIT_MODE_LABEL = 'Arrange market indices';
export const DASHBOARD_INDEX_DONE_EDITING_LABEL = 'Done arranging';
export const DASHBOARD_INDEX_CHOOSE_VISIBLE_LABEL = 'Choose visible market indices';
export const DASHBOARD_INDEX_HIDE_CARD_LABEL_PREFIX = 'Hide';
export const DASHBOARD_INDEX_DRAG_HINT = 'Drag to reorder';

/** Destination and spoken name of each dashboard card link. */
export const DASHBOARD_CARD_LINKS = {
  health: { to: ROUTES.REBALANCING, label: 'Open rebalancing' },
  equity: { to: PORTFOLIO_POSITIONS_PATH, label: 'Open portfolio' },
  positions: { to: PORTFOLIO_POSITIONS_PATH, label: 'Open portfolio positions' },
  watchlist: { to: PORTFOLIO_WATCHLIST_PATH, label: 'Open watchlist' },
} as const;
/** Placeholder sector rows while alignment data hydrates — matches All-Weather buckets. */
export const DASHBOARD_HEALTH_SECTOR_PLACEHOLDER_COUNT = 5;
export const TICKER_AVATAR_SIZE_PX = {
  xs: 18,
  sm: 24,
  md: 30,
} as const;
export const NEWS_PAGE_INITIAL_VISIBLE = 12;
export const NEWS_PAGE_LOAD_MORE_STEP = 10;

export const AI_NEWS_SUMMARY_MAX_TICKERS = 5;
export const AI_NEWS_SUMMARY_MIN_TICKERS = 1;
export const THEME_STORAGE_KEY = 'krepton_theme';
export const BEGINNER_TUTORIAL_STORAGE_KEY_PREFIX = 'krepton_beginner_tutorial_v1:';
export const BEGINNER_TUTORIAL_COMPLETED_VALUE = 'completed';
export const BEGINNER_TUTORIAL_OPEN_EVENT = 'krepton:beginner-tutorial-open';
export const BEGINNER_TUTORIAL_SAMPLE_TICKER = 'MSFT';
export const BEGINNER_TUTORIAL_CHAT_QUERY = 'chat';
export const BEGINNER_TUTORIAL_CHAT_OPEN_VALUE = 'open';
export const BEGINNER_TUTORIAL_CARD_WIDTH_PX = 320;
export const BEGINNER_TUTORIAL_CARD_ESTIMATED_HEIGHT_PX = 220;
export const BEGINNER_TUTORIAL_CARD_GAP_PX = 16;
export const BEGINNER_TUTORIAL_VIEWPORT_MARGIN_PX = 12;
export const BEGINNER_TUTORIAL_HIGHLIGHT_PADDING_PX = 0;
export const BEGINNER_TUTORIAL_MIN_TARGET_SIZE_PX = 24;
export const BEGINNER_TUTORIAL_ANCHOR_RETRY_INTERVAL_MS = 200;
export const BEGINNER_TUTORIAL_ANCHOR_RETRY_DURATION_MS = 4000;
export const BEGINNER_TUTORIAL_ANCHOR_ATTRIBUTE = 'data-tutorial-anchor';
export const BEGINNER_TUTORIAL_CLIP_ATTRIBUTE = 'data-tutorial-clip';
export const BEGINNER_TUTORIAL_LAYOUT_TRANSITION_PROPERTIES = ['width', 'margin-left'] as const;

export const BEGINNER_TUTORIAL_ANCHORS = {
  dashboard: 'dashboard',
  dashboardCard: 'dashboard-card',
  sidebar: 'sidebar',
  bottomNav: 'bottom-nav',
  importer: 'importer',
  importerCard: 'importer-card',
  positions: 'positions',
  rebalancing: 'rebalancing',
  rebalancingCard: 'rebalancing-card',
  news: 'news',
  tickerChat: 'ticker-chat',
} as const;

export function buildBeginnerTutorialTickerPath(): string {
  return `${buildTickerDetailPath(BEGINNER_TUTORIAL_SAMPLE_TICKER)}?${BEGINNER_TUTORIAL_CHAT_QUERY}=${BEGINNER_TUTORIAL_CHAT_OPEN_VALUE}`;
}

export const THEME_OPTIONS = ['dark', 'light'] as const;
export const PREFERS_COLOR_SCHEME_LIGHT_QUERY = '(prefers-color-scheme: light)';

// Fallback when Yahoo logo is missing or blocked (e.g. adblock on "visa" CDN paths).
export const FMP_STOCK_LOGO_URL_TEMPLATE =
  'https://financialmodelingprep.com/image-stock/{ticker}.png';
export type Theme = (typeof THEME_OPTIONS)[number];
/** Used only when OS preference cannot be read. */
export const DEFAULT_THEME: Theme = 'dark';
/** Tab icon. Light theme uses the black stem; dark theme uses the white stem. */
export const BRAND_FAVICON_PATH_BY_THEME: Record<Theme, string> = {
  light: '/favicon.svg',
  dark: '/favicon-dark.svg',
};

export const AI_NEWS_BRIEFING_SESSION_STORAGE_KEY = 'krepton_ai_news_briefing_v2';
export const AI_NEWS_BRIEFING_SP500_TICKER = 'SPY';
export const AI_NEWS_BRIEFING_SP500_LABEL = 'S&P 500';
export const AI_NEWS_BRIEFING_COST_BASIS_TOOLTIP =
  'Adds your position size, average buy price, and unrealized P/L to the AI prompt for more personalized insights. Only data for the selected tickers is sent — no email, account IDs, or other personal information.';

export const STOCK_COMPARE_MAX_TICKERS = 4;
export const STOCK_COMPARE_MIN_TICKERS = 2;
export const STOCK_SEARCH_DEBOUNCE_MS = 350;
export const HEADER_TICKER_SEARCH_MAX_RESULTS = 8;
export const HEADER_TICKER_SEARCH_INPUT_ID = 'header-ticker-search';
export const HEADER_TICKER_SEARCH_INPUT_NAME = 'ticker';
export const STOCK_SEARCH_DROPDOWN_LIMIT = 8;
export const TICKER_SEARCH_RETRY_LABEL = 'Try again';
export const MARKET_MOVERS_COUNT = 10;

export const BACKTEST_MAX_TICKERS = 4;
export const BACKTEST_MIN_TICKERS = 1;
export const BACKTEST_DEFAULT_AMOUNT = 1000;
export const BACKTEST_MIN_AMOUNT = 1;
export const BACKTEST_MAX_AMOUNT = 10_000_000;
export const BACKTEST_BENCHMARK_LABEL = 'S&P 500';
export const BACKTEST_ALLOCATION_TOTAL_PERCENT = 100;
export const BACKTEST_ALLOCATION_TOLERANCE = 0.01;

export const BACKTEST_PERIODS = [
  { value: '1y', label: '1Y' },
  { value: '3y', label: '3Y' },
  { value: '5y', label: '5Y' },
  { value: '10y', label: '10Y' },
] as const;

export type BacktestPeriod = (typeof BACKTEST_PERIODS)[number]['value'];

export const ERROR_MESSAGES = {
  UNKNOWN: 'Something went wrong. Please try again.',
  APP_RENDER_FAILED:
    'This page ran into an unexpected error. You can try again without leaving the app.',
  NETWORK: 'Unable to connect. Check your internet connection and try again.',
  TIMEOUT: 'The request timed out. Please try again.',
  SERVER: 'The service is temporarily unavailable. Please try again later.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  CONFLICT: 'This action conflicts with existing data.',
  RATE_LIMIT: 'Too many requests. Please wait a moment and try again.',
  AUTH_LOGIN_FAILED: 'Unable to sign in. Please check your credentials and try again.',
  AUTH_REGISTER_FAILED: 'Unable to create your account. Please try again.',
  AUTH_GOOGLE_LOGIN_FAILED: 'Unable to sign in with Google. Please try again.',
  AUTH_GOOGLE_REQUIRES_TERMS:
    'Agree to the Terms of Service and Privacy Policy to continue with Google.',
  AUTH_VERIFY_EMAIL_FAILED: 'Unable to verify your email. The link may be invalid or expired.',
  AUTH_RESEND_VERIFICATION_FAILED: 'Unable to resend verification email. Please try again.',
  AUTH_CHANGE_PASSWORD_FAILED: 'Unable to change password. Please try again.',
  AUTH_GOOGLE_STEP_UP_FAILED: 'Unable to confirm with Google. Please try again.',
  AUTH_DELETE_ACCOUNT_FAILED: 'Unable to delete your account. Please try again.',
  AUTH_FORGOT_PASSWORD_FAILED: 'Unable to send password reset instructions. Please try again.',
  AUTH_RESET_PASSWORD_FAILED: 'Unable to reset password. The link may be invalid or expired.',
  PORTFOLIO_LOAD_FAILED: 'Unable to load portfolio data. Please try again.',
  PORTFOLIO_DELETE_DATA_FAILED: 'Unable to delete portfolio data. Please try again.',
  PORTFOLIO_EXPORT_FAILED: 'Unable to export portfolio data. Please try again.',
  PORTFOLIO_NEWS_FAILED: 'Unable to load portfolio news. Please try again.',
  AI_NEWS_SUMMARY_FAILED: 'Unable to generate AI news summary. Please try again.',
  AI_NEWS_SUMMARY_QUOTA_FAILED: 'Unable to load AI quota. Please try again.',
  PORTFOLIO_POSITION_ADD_FAILED: 'Unable to add the position. Please try again.',
  PORTFOLIO_POSITION_CLOSE_FAILED: 'Unable to close the position. Please try again.',
  PORTFOLIO_POSITION_DELETE_FAILED: 'Unable to delete the position. Please try again.',
  PORTFOLIO_TRANSACTION_DELETE_FAILED: 'Unable to remove the purchase. Please try again.',
  WATCHLIST_LOAD_FAILED: 'Unable to load watchlist. Please try again.',
  WATCHLIST_ADD_FAILED: 'Unable to add the ticker. Please try again.',
  WATCHLIST_DELETE_FAILED: 'Unable to remove the ticker. Please try again.',
  IMPORT_PREVIEW_FAILED: 'Unable to read the broker file. Please check the format and try again.',
  IMPORT_CONFIRM_FAILED: 'Unable to complete the import. Please try again.',
  BROKER_SYNC_CONNECT_FAILED: 'Unable to open the brokerage connection portal. Please try again.',
  BROKER_SYNC_PREVIEW_FAILED: 'Unable to load connected holdings. Please try again.',
  BROKER_SYNC_CONFIRM_FAILED: 'Unable to sync connected holdings. Please try again.',
  BROKER_SYNC_LIST_FAILED: 'Unable to load connected brokerages. Please try again.',
  BROKER_SYNC_DISCONNECT_FAILED: 'Unable to disconnect that brokerage. Please try again.',
  SNAPTRADE_NOT_CONFIGURED:
    'Broker sync is not configured on this server yet. Upload a statement or ask an admin for Plus.',
  STOCK_SEARCH_FAILED: 'Unable to search tickers right now. Please try again.',
  STOCK_COMPARE_FAILED: 'Unable to load comparison data. Please try again.',
  STOCK_MOVERS_FAILED: 'Unable to load market movers. Please try again.',
  STOCK_BACKTEST_FAILED: 'Unable to run backtest. Please try again.',
  STOCK_TICKER_LOAD_FAILED: 'Unable to load ticker details. Please try again.',
  STOCK_TICKER_NEWS_FAILED: 'Unable to load news for this ticker. Please try again.',
  STOCK_INVALID_TICKER: 'That ticker symbol looks invalid.',
  DIVIDEND_CALENDAR_FAILED: 'Unable to load dividend calendar. Please try again.',
  PORTFOLIO_REBALANCING_FAILED: 'Unable to load rebalancing analysis. Please try again.',
  PORTFOLIO_REBALANCING_SAVE_FAILED: 'Unable to save rebalancing strategy. Please try again.',
  AI_ALIGNMENT_EXPLAIN_FAILED: 'Unable to generate alignment explanation. Please try again.',
  AI_ALIGNMENT_EXPLAIN_QUOTA_FAILED: 'Unable to load AI quota. Please try again.',
  AI_TICKER_CHAT_FAILED: 'Unable to get an AI reply. Please try again.',
  AI_TICKER_CHAT_QUOTA_FAILED: 'Unable to load AI chat quota. Please try again.',
  AI_TICKER_CHAT_EMPTY_MESSAGE: 'Enter a question about this ticker.',
  BILLING_CHECKOUT_FAILED: 'Unable to start checkout. Please try again.',
  BILLING_CHECKOUT_OPENED:
    'Complete payment in the Paddle window. Your plan updates automatically after confirmation.',
  BILLING_PORTAL_FAILED: 'Unable to open the billing portal. Please try again.',
  BILLING_ADMIN_GRANT_FAILED: 'Unable to grant complimentary access. Please try again.',
  BILLING_PADDLE_UNAVAILABLE: 'Paddle checkout is not configured in this browser build.',
  BILLING_NOT_CONFIGURED:
    'Paid checkout is not configured on this server yet. Complimentary access can still be granted by an admin.',
} as const;

export const AI_ALIGNMENT_EXPLAIN_SESSION_STORAGE_KEY = 'krepton_ai_alignment_explain_v1';
export const STRATEGY_DRIFT_ALERT_SESSION_STORAGE_KEY = 'krepton_strategy_drift_alert_dismissed_v1';
export const REBALANCING_ALLOCATION_CANCEL_LABEL = 'Cancel';
export const REBALANCING_PERMANENT_CASH_BUCKET_ID = 'cash';
export const REBALANCING_PERMANENT_STRATEGY_ID = 'harry-browne-permanent';
export const REBALANCING_HEALTH_BADGE_HINT_LABEL = 'How to match tickers to these buckets';
export const REBALANCING_HEALTH_BADGE_HINT_TEXT =
  'Open a ticker and look at its colored asset-class badges. The names match the buckets on this page, so you can look for stocks and funds that fit a sleeve you are short. Ask the AI chat whether that ticker fits.';
export const REBALANCING_CASH_SLEEVE_HELP_LABEL = 'How this cash sleeve is counted';
export const REBALANCING_CASH_SLEEVE_HELP_TEXT =
  'The app counts only Treasury bill funds it can see, such as a 0–3 month T-bill ETF or a Treasury money-market fund. Cash you keep yourself, in a bank or anywhere this portfolio cannot see, is not included. Turn this sleeve off if you hold that reserve yourself. The other three sleeves are then scored as the whole 100%.';
export const REBALANCING_CASH_SLEEVE_INCLUDE_LABEL = 'Include in analysis';
export const REBALANCING_MAPPING_EXCLUDED_LABEL = 'Not included in this analysis';
export const REBALANCING_STRATEGY_GUIDE_OPEN_LABEL = 'Read about this strategy';
export const REBALANCING_STRATEGY_GUIDE_CLOSE_LABEL = 'Close';
export const REBALANCING_STRATEGY_GUIDE_KICKER = 'Published model';
export const REBALANCING_STRATEGY_GUIDE_SWITCH_LABEL = 'Choose a model to read';
export const REBALANCING_STRATEGY_GUIDE_SOURCE_PREFIX = 'Original publication';
export const REBALANCING_STRATEGY_GUIDE_DISCLAIMER =
  'This describes a published allocation model by its author. It is not a Krepton strategy, and it is not a recommendation to buy, sell, or hold any security.';

export {
  AI_GENERATED_HALLUCINATION_CAVEAT,
  AI_GENERATED_LABEL,
  LEGAL_AUTH_COOKIE_NAME,
  LEGAL_CONTACT_EMAIL,
  LEGAL_COPYRIGHT_YEAR,
  LEGAL_DOCUMENTS_PUBLIC_DIR,
  LANDING_NOT_FINANCIAL_ASSISTANT,
  LEGAL_LAST_UPDATED,
  LEGAL_NOT_INVESTMENT_ADVICE,
  LEGAL_REBALANCING_DISCLAIMER,
} from './content/legalConstants';

export const REBALANCING_ALLOCATION_TOTAL_PERCENT = 100;
export const REBALANCING_ALLOCATION_TOLERANCE = 0.01;
export const REBALANCING_CURRENT_BAR_COLOR = '#3b82f6';
export const REBALANCING_TARGET_BAR_COLOR = '#10b981';

export const REBALANCING_ASSET_CLASS_COLORS = {
  equities: '#10b981',
  lt_bonds: '#6366f1',
  it_bonds: '#3b82f6',
  gold: '#f59e0b',
  commodities: '#f97316',
} as const;

/** Ticker-page badge colors (readable without relying on green/red P&L cues). */
export const ASSET_CLASS_BADGE_COLORS = {
  equities: '#0f766e',
  sp500: '#0d9488',
  us_total: '#14b8a6',
  intl_stock: '#0284c7',
  lt_bonds: '#6366f1',
  it_bonds: '#3b82f6',
  core_bond: '#4f46e5',
  gold: '#d97706',
  commodities: '#c2410c',
  cash: '#64748b',
  tbill: '#94a3b8',
  other: '#64748b',
} as const;

export const ASSET_CLASS_BADGE_FALLBACK_COLOR = '#64748b';
export const ASSET_CLASS_BASIS_TITLE = 'Classification basis';
export const ASSET_CLASS_BASIS_INTRO =
  'Classified by our rebalancing rules from Yahoo quote type and fund profile data. This describes the instrument; it is not suitability advice.';
export const ASSET_CLASS_BASIS_CLOSE_LABEL = 'Close';
export const ASSET_CLASS_BADGE_SKELETON_COUNT = 2;

const REBALANCING_DISPLAY_COLOR_BY_HEX: Record<string, string> = {
  [REBALANCING_ASSET_CLASS_COLORS.lt_bonds]: 'var(--color-rebalancing-lt-bonds)',
};

/** Maps API bucket hex to a theme token when contrast needs a per-theme tweak. */
export function resolveRebalancingDisplayColor(hexColor: string): string {
  return REBALANCING_DISPLAY_COLOR_BY_HEX[hexColor.trim().toLowerCase()] ?? hexColor;
}
