import { Router } from 'express';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { HealthController } from './health.controller.js';

export function createHealthRouter(): Router {
  const router = Router();
  const controller = new HealthController();

  router.get('/', createRateLimiter({ maxRequests: 120, windowSeconds: 60 }), controller.getHealth);

  return router;
}
