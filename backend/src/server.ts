import { createApp } from './app.js';
import { env } from './core/config/env.js';
import { logger } from './core/logger/logger.js';
import { startErrorTracking } from './core/monitoring/errorTracking.js';
import { startExpiredTestsJob } from './jobs/finishExpiredTests.js';
import { startEmbeddingWorker } from './workers/embeddingWorker.js';
import { startImportWorker } from './workers/importQueue.js';

await startErrorTracking();
const app = createApp();

app.listen(env.PORT, () => {
  logger.info('chakri-prep backend server started', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
  });
  startImportWorker();
  startEmbeddingWorker();
  startExpiredTestsJob();
});
