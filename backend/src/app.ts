import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './core/config/env.js';
import { errorHandler } from './core/middleware/errorHandler.js';
import { createArticlesRouter } from './modules/articles/index.js';
import { createAuthRouter } from './modules/auth/index.js';
import { createDailyTasksRouter } from './modules/daily-tasks/index.js';
import { createDedupeRouter } from './modules/dedupe/index.js';
import { createFocusPlansRouter } from './modules/focus-plans/index.js';
import { createHealthRouter } from './modules/health/index.js';
import { createImportsRouter } from './modules/imports/index.js';
import { createQuestionsRouter } from './modules/questions/index.js';
import { createTaxonomyRouter } from './modules/taxonomy/index.js';
import { createTestsRouter } from './modules/tests/index.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', createHealthRouter());
  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/taxonomy', createTaxonomyRouter());
  app.use('/api/v1/questions', createQuestionsRouter());
  app.use('/api/v1/imports', createImportsRouter());
  app.use('/api/v1/duplicates', createDedupeRouter());
  app.use('/api/v1/articles', createArticlesRouter());
  app.use('/api/v1/daily-tasks', createDailyTasksRouter());
  app.use('/api/v1/focus-plans', createFocusPlansRouter());
  app.use('/api/v1/tests', createTestsRouter());

  app.use(errorHandler);

  return app;
}
