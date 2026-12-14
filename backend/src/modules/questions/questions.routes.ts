import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { QuestionsController } from './questions.controller.js';

export function createQuestionsRouter(): Router {
  const router = Router();
  const controller = new QuestionsController();

  const rateLimit = createRateLimiter({
    keyPrefix: 'questions-admin',
    maxRequests: 120,
    windowSeconds: 60,
  });

  router.use(requireAuth, requireRole(STAFF_ROLES), rateLimit);

  router.get('/', controller.list);
  router.get('/:id', controller.getDetail);
  router.post('/', controller.create);
  router.put('/:id', controller.update);

  return router;
}
