import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { AuthController } from './auth.controller.js';

export function createAuthRouter(): Router {
  const router = Router();
  const controller = new AuthController();

  const authRateLimit = createRateLimiter({
    maxRequests: 60,
    windowSeconds: 60,
  });

  router.use(requireAuth, authRateLimit);
  router.get('/me', controller.getMe);
  router.patch('/me', controller.updateMe);
  router.delete('/me', controller.deleteMe);
  router.get('/admin-check', requireRole(STAFF_ROLES), controller.adminCheck);

  return router;
}
