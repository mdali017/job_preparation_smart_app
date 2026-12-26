import { Router } from 'express';
import { requireAuth } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { TestsController } from './tests.controller.js';

/** Only choosing questions happens here; taking a test goes straight to database functions. */
export function createTestsRouter(): Router {
  const router = Router();
  const controller = new TestsController();

  router.use(
    requireAuth,
    createRateLimiter({ maxRequests: 120, windowSeconds: 60 })
  );
  router.post('/preview', controller.preview);
  router.post(
    '/',
    createRateLimiter({ maxRequests: 20, windowSeconds: 60 }),
    controller.create
  );

  return router;
}
