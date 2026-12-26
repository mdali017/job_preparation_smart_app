import { Router } from 'express';
import { requireAuth, requireRole } from '../../core/middleware/authGuard.js';
import { createRateLimiter } from '../../core/rate-limit/rateLimiter.js';
import { STAFF_ROLES } from '../../shared/roles.js';
import { TaxonomyController } from './taxonomy.controller.js';

export function createTaxonomyRouter(): Router {
  const router = Router();
  const controller = new TaxonomyController();

  const writeRateLimit = createRateLimiter({
    maxRequests: 120,
    windowSeconds: 60,
  });

  router.get(
    '/tree',
    createRateLimiter({ maxRequests: 300, windowSeconds: 60 }),
    controller.getTree
  );

  router.use(requireAuth, requireRole(STAFF_ROLES), writeRateLimit);

  router.post('/exams', controller.createExam);
  router.patch('/exams/:id', controller.updateExam);
  router.delete('/exams/:id', controller.deleteExam);

  router.post('/subjects', controller.createSubject);
  router.patch('/subjects/reorder', controller.reorderSubjects);
  router.patch('/subjects/:id', controller.updateSubject);
  router.delete('/subjects/:id', controller.deleteSubject);

  router.post('/topics', controller.createTopic);
  router.patch('/topics/reorder', controller.reorderTopics);
  router.patch('/topics/:id', controller.updateTopic);
  router.delete('/topics/:id', controller.deleteTopic);

  router.put('/syllabi', controller.upsertSyllabus);
  router.delete('/syllabi/:id', controller.deleteSyllabus);

  return router;
}
