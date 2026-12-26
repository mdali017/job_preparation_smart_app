import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { DedupeController } from './dedupe.controller.js';

export function createDedupeRouter(): Router {
  const router = Router();
  const controller = new DedupeController();

  router.use(
    requireAuth,
    requireRole(STAFF_ROLES),
    createRateLimiter({ maxRequests: 120, windowSeconds: 60 })
  );
  router.get('/', controller.list);
  router.post('/:eventId/decision', controller.decide);

  return router;
}
