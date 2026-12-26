import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { ImportsController } from './imports.controller.js';

export function createImportsRouter(): Router {
  const router = Router();
  const controller = new ImportsController();

  // The review screen polls every few seconds while pages are being read.
  router.use(
    requireAuth,
    requireRole(STAFF_ROLES),
    createRateLimiter({ maxRequests: 240, windowSeconds: 60 })
  );
  const createLimit = createRateLimiter({
    maxRequests: 20,
    windowSeconds: 60 * 60,
  });

  router.get('/setup', controller.setup);
  router.get('/', controller.list);
  router.post('/', createLimit, controller.create);
  router.get('/:id', controller.getDetail);
  router.post('/:id/process', controller.process);
  router.post('/:id/pages/:pageNo/paste', controller.paste);
  router.post('/:id/questions/publish', controller.publishMany);
  router.put('/:id/questions/:questionId', controller.reviewQuestion);
  router.post('/:id/questions/:questionId/duplicate', controller.decideDuplicate);
  router.post('/:id/events/:eventId/exams', controller.decideExamNames);
  router.put('/:id/sections/:sectionId', controller.saveSection);
  router.post('/:id/sections/:sectionId/approve', controller.approveSection);
  router.post('/:id/sections/:sectionId/reject', controller.rejectSection);

  return router;
}
