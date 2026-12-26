import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { ArticlesController } from './articles.controller.js';

/** Staff routes for topic notes; learners read published notes straight from the database. */
export function createArticlesRouter(): Router {
  const router = Router();
  const controller = new ArticlesController();

  router.use(
    requireAuth,
    requireRole(STAFF_ROLES),
    createRateLimiter({ maxRequests: 240, windowSeconds: 60 })
  );
  router.get('/', controller.list);
  router.get('/:topicId', controller.getTopicNote);
  router.put('/:topicId', controller.save);
  router.post('/:topicId/compare', controller.compare);
  router.post(
    '/:topicId/draft',
    createRateLimiter({ maxRequests: 10, windowSeconds: 60 }),
    controller.draft
  );

  return router;
}
