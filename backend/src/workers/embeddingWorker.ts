import { isGeminiConfigured } from '../core/ai/geminiClient.js';
import { getSupabaseAdminClient } from '../core/database/supabaseClient.js';
import { logger } from '../core/logger/logger.js';
import { DedupeRepository, indexMissingQuestions } from '../modules/dedupe/index.js';

const INTERVAL_MS = 5 * 60 * 1000;

/** Gives questions typed or edited by hand their embedding, a small batch at a time. */
export function startEmbeddingWorker(): void {
  if (!isGeminiConfigured()) return;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const done = await indexMissingQuestions(new DedupeRepository(getSupabaseAdminClient()));
      if (done > 0) logger.info('Questions embedded', { done });
    } catch (error) {
      logger.warn('Embedding run stopped, will try again', {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      running = false;
    }
  };

  setInterval(() => void tick(), INTERVAL_MS).unref();
}
