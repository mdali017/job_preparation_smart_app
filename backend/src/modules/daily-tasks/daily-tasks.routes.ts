import { Router } from 'express';
import { requireAuth } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { DailyTasksController } from './daily-tasks.controller.js';

export function createDailyTasksRouter(): Router {
  const router = Router();
  const controller = new DailyTasksController();

  router.use(
    requireAuth,
    createRateLimiter({ maxRequests: 120, windowSeconds: 60 })
  );
  // POST, because the first call of a day creates the task.
  router.post('/today', controller.today);

  return router;
}
