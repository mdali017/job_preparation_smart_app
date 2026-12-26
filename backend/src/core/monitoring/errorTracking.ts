import { env } from '../config/env.js';
import { logger, onLoggedError } from '../logger/logger.js';

/** Sends logged errors to Sentry when SENTRY_DSN is set; does nothing otherwise. */
export async function startErrorTracking(): Promise<void> {
  if (!env.SENTRY_DSN) return;
  const Sentry = await import('@sentry/node');
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    // On by default in this SDK; answers, addresses and tokens have no place in a report.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0,
  });
  onLoggedError((message, meta) => {
    Sentry.captureMessage(message, { level: 'error', ...(meta ? { extra: meta } : {}) });
  });
  logger.info('Error tracking is on');
}
