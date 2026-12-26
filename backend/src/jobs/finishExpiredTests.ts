import { getSupabaseAdminClient } from '../core/database/supabaseClient.js';
import { logger } from '../core/logger/logger.js';
import { TestsRepository } from '../modules/tests/index.js';

const INTERVAL_MS = 60 * 1000;
/** One missed minute is a hiccup; several in a row need someone to look. */
const ALERT_AFTER = 5;

/** Scores tests whose time ran out while nobody had them open. */
export function startExpiredTestsJob(): void {
  let failures = 0;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const done = await new TestsRepository(getSupabaseAdminClient()).finishExpired();
      if (done > 0) logger.info('Expired tests scored', { done });
      failures = 0;
    } catch (error) {
      failures += 1;
      const details = { failures, error: error instanceof Error ? error.message : String(error) };
      if (failures === ALERT_AFTER) logger.error('Expired tests are not being scored', details);
      else logger.warn('Could not score expired tests, will try again', details);
    } finally {
      running = false;
    }
  };

  setInterval(() => void tick(), INTERVAL_MS).unref();
}
