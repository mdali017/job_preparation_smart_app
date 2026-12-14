import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { AuthController } from './auth.controller.js';

export function createAuthRouter(): Router {
  const router = Router();
  const controller = new AuthController();

  const authRateLimit = createRateLimiter({
    keyPrefix: 'auth',
    maxRequests: 60,
    windowSeconds: 60,
  });

  router.use(authRateLimit);
  router.get('/me', requireAuth, controller.getMe);
  router.patch('/me', requireAuth, controller.updateMe);
  router.get('/admin-check', requireAuth, requireRole(STAFF_ROLES), controller.adminCheck);

  return router;
}
