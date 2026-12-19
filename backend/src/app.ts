import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './core/config/env.js';
import { errorHandler } from './core/middleware/errorHandler.js';
import { createAuthRouter } from './modules/auth/index.js';
import { createHealthRouter } from './modules/health/index.js';
import { createImportsRouter } from './modules/imports/index.js';
import { createQuestionsRouter } from './modules/questions/index.js';
import { createTaxonomyRouter } from './modules/taxonomy/index.js';

export function createApp(): Express {
  const app = express();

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

  app.use(errorHandler);

  return app;
}
