import { createApp } from './app.js';
import { env } from './core/config/env.js';
import { logger } from './core/logger/logger.js';
import { startImportWorker } from './workers/importQueue.js';

const app = createApp();

app.listen(env.PORT, () => {
  logger.info('chakri-prep backend server started', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
  });
  startImportWorker();
});
