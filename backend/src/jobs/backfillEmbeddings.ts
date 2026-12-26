import { getSupabaseAdminClient } from '../core/database/supabaseClient.js';
import { logger } from '../core/logger/logger.js';
import { DedupeRepository, indexMissingQuestions } from '../modules/dedupe/index.js';

/** `npm run embed:backfill`: embeds every question that has no embedding yet. */
const repository = new DedupeRepository(getSupabaseAdminClient());
let total = 0;
for (;;) {
  const done = await indexMissingQuestions(repository);
  if (done === 0) break;
  total += done;
  logger.info('Embedding questions', { total });
}
logger.info('Backfill finished', { total });
