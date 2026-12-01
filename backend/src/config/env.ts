import 'dotenv/config';
import {
  JWT_SECRET_PLACEHOLDER,
  PORTFOLIO_SECRET_PLACEHOLDER,
  PRODUCTION_JWT_SECRET_ERROR,
  PRODUCTION_PORTFOLIO_SECRET_ERROR,
} from '../constants.js';

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

function parseBooleanEnv(key: string, fallback: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) {
    return fallback;
  }

  return value === 'true' || value === '1';
}

function parseAdminEmails(raw: string): string[] {
  return raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0);
}

export const env = {
  port: parseInt(optionalEnv('PORT', '3001'), 10),
  frontendUrl: optionalEnv('FRONTEND_URL', 'http://localhost:5173'),
  nodeEnv: optionalEnv('NODE_ENV', 'development'),
  jwtSecret: optionalEnv('JWT_SECRET', JWT_SECRET_PLACEHOLDER),
  jwtExpiresIn: optionalEnv('JWT_EXPIRES_IN', '15m'),
  jwtRefreshExpiresIn: optionalEnv('JWT_REFRESH_EXPIRES_IN', '7d'),
  databaseUrl: optionalEnv('DATABASE_URL', ''),
  seedDemoPassword: optionalEnv('SEED_DEMO_PASSWORD', ''),
  // Used to compute HMAC(userId) stored as owner_token in portfolio_accounts.
  // Without this secret an attacker who dumps the DB cannot link positions to users.
  portfolioSecret: optionalEnv('PORTFOLIO_SECRET', PORTFOLIO_SECRET_PLACEHOLDER),
  geminiApiKey: optionalEnv('GEMINI_API_KEY', ''),
  geminiGroundingEnabled: parseBooleanEnv('GEMINI_GROUNDING_ENABLED', false),
  googleClientId: optionalEnv('GOOGLE_CLIENT_ID', ''),
  smtpHost: optionalEnv('SMTP_HOST', ''),
  smtpPort: parseInt(optionalEnv('SMTP_PORT', '587'), 10),
  smtpUser: optionalEnv('SMTP_USER', ''),
  smtpPassword: optionalEnv('SMTP_PASSWORD', ''),
  smtpFrom: optionalEnv('SMTP_FROM', 'Krepton Analytics <noreply@krepton.local>'),
  paddleApiKey: optionalEnv('PADDLE_API_KEY', ''),
  paddleWebhookSecret: optionalEnv('PADDLE_WEBHOOK_SECRET', ''),
  paddleEnv: optionalEnv('PADDLE_ENV', 'sandbox'),
  paddlePlusMonthlyPriceId: optionalEnv('PADDLE_PLUS_MONTHLY_PRICE_ID', ''),
  paddlePlusAnnualPriceId: optionalEnv('PADDLE_PLUS_ANNUAL_PRICE_ID', ''),
  adminEmails: parseAdminEmails(optionalEnv('ADMIN_EMAILS', '')),
  snaptradeClientId: optionalEnv('SNAPTRADE_CLIENT_ID', ''),
  snaptradeConsumerKey: optionalEnv('SNAPTRADE_CONSUMER_KEY', ''),
} as const;

export const isGoogleAuthConfigured = env.googleClientId.length > 0;
export const isSmtpConfigured =
  env.smtpHost.length > 0 && env.smtpUser.length > 0 && env.smtpPassword.length > 0;

export const isGeminiConfigured = env.geminiApiKey.length > 0;
export const isGeminiGroundingEnabled = env.geminiGroundingEnabled && isGeminiConfigured;

export const isDevelopment = env.nodeEnv === 'development';
export const isProduction = env.nodeEnv === 'production';
export const isTest = env.nodeEnv === 'test';

export const isPaddleBillingConfigured =
  env.paddleApiKey.length > 0 &&
  env.paddleWebhookSecret.length > 0 &&
  env.paddlePlusMonthlyPriceId.length > 0 &&
  env.paddlePlusAnnualPriceId.length > 0;

export const isSnaptradeConfigured =
  env.snaptradeClientId.length > 0 && env.snaptradeConsumerKey.length > 0;

export function isAdminEmail(email: string): boolean {
  return env.adminEmails.includes(email.trim().toLowerCase());
}

function isUsableProductionSecret(value: string, placeholder: string): boolean {
  return value.trim().length > 0 && value !== placeholder;
}

/** Refuses to boot production with a missing or placeholder signing secret. */
export function assertProductionSecrets(
  nodeEnv: string = env.nodeEnv,
  jwtSecret: string = env.jwtSecret,
  portfolioSecret: string = env.portfolioSecret
): void {
  if (nodeEnv !== 'production') {
    return;
  }

  if (!isUsableProductionSecret(jwtSecret, JWT_SECRET_PLACEHOLDER)) {
    throw new Error(PRODUCTION_JWT_SECRET_ERROR);
  }

  if (!isUsableProductionSecret(portfolioSecret, PORTFOLIO_SECRET_PLACEHOLDER)) {
    throw new Error(PRODUCTION_PORTFOLIO_SECRET_ERROR);
  }
}
