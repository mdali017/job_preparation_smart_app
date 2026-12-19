import { isGeminiConfigured } from '../core/ai/geminiClient.js';
import { getSupabaseAdminClient } from '../core/database/supabaseClient.js';
import { logger } from '../core/logger/logger.js';
import { ImportsRepository, importRunner } from '../modules/imports/index.js';

const RESUME_INTERVAL_MS = 10 * 60 * 1000;

/**
 * Continues unfinished imports after a restart and after a quota pause.
 * Assumes one backend process: it returns every half-read page to the queue on start.
 */
export function startImportWorker(): void {
  if (!isGeminiConfigured()) {
    logger.info('GEMINI_API_KEY not set: page import runs in copy-paste mode only');
    return;
  }

  const warn = (error: unknown) =>
    logger.warn('Could not resume imports', {
      error: error instanceof Error ? error.message : String(error),
    });

  void (async () => {
    await new ImportsRepository(getSupabaseAdminClient()).resetInterruptedPages();
    await importRunner.resume();
  })().catch(warn);

  setInterval(() => void importRunner.resume().catch(warn), RESUME_INTERVAL_MS).unref();
}
