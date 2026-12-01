import type { Request, Response } from 'express';
import { pingDatabase } from '../config/db.js';
import {
  DATABASE_STATUS_DOWN,
  DATABASE_STATUS_UP,
  HEALTH_STATUS_OK,
  HEALTH_STATUS_UNAVAILABLE,
  LOG_EVENT,
} from '../constants.js';
import { logger } from '../utils/logger.js';

function healthTimestamp(): string {
  return new Date().toISOString();
}

/** Process liveness. Does not open a database connection. */
export function getLiveness(_req: Request, res: Response): void {
  res.json({ status: HEALTH_STATUS_OK, timestamp: healthTimestamp() });
}

/** Readiness. Reports whether the database accepts a connection. */
export async function getReadiness(_req: Request, res: Response): Promise<void> {
  try {
    await pingDatabase();
    res.json({
      status: HEALTH_STATUS_OK,
      database: DATABASE_STATUS_UP,
      timestamp: healthTimestamp(),
    });
  } catch (error) {
    logger.error({ event: LOG_EVENT.DB_CONNECTION_FAILED, err: error }, 'Readiness check failed');
    res.status(503).json({
      status: HEALTH_STATUS_UNAVAILABLE,
      database: DATABASE_STATUS_DOWN,
      timestamp: healthTimestamp(),
    });
  }
}
