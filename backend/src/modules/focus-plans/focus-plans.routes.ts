import { Router } from 'express';
import { requireAuth } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { FocusPlansController } from './focus-plans.controller.js';

export function createFocusPlansRouter(): Router {
  const router = Router();
  const controller = new FocusPlansController();

  router.use(
    requireAuth,
    createRateLimiter({ maxRequests: 120, windowSeconds: 60 })
  );
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/weak-topics', controller.weakTopics);
  router.post('/availability', controller.availability);
  router.get('/:id', controller.getDetail);
  router.put('/:id/status', controller.changeStatus);

  return router;
}
