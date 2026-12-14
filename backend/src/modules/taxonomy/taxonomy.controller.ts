import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/AppError.js';
import {
  createExamSchema,
  createSubjectSchema,
  createTopicSchema,
  reorderNodesSchema,
  updateExamSchema,
  updateSubjectSchema,
  updateTopicSchema,
  upsertSyllabusSchema,
} from './taxonomy.schema.js';
import { TaxonomyService } from './taxonomy.service.js';

const uuidParamSchema = z.string().uuid('অবৈধ আইডি');

function requireAccessToken(req: Request): string {
  if (!req.authUser?.accessToken) {
    throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
  }
  return req.authUser.accessToken;
}

export class TaxonomyController {
  constructor(private readonly service = new TaxonomyService()) {}

  getTree = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tree = await this.service.getTree();
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.status(200).json(tree);
    } catch (error) {
      next(error);
    }
  };

  createExam = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const input = createExamSchema.parse(req.body);
      const exam = await this.service.createExam(token, input);
      res.status(201).json({ exam });
    } catch (error) {
      next(error);
    }
  };

  updateExam = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      const input = updateExamSchema.parse(req.body);
      const exam = await this.service.updateExam(token, id, input);
      res.status(200).json({ exam });
    } catch (error) {
      next(error);
    }
  };

  deleteExam = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      await this.service.deleteExam(token, id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  createSubject = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const input = createSubjectSchema.parse(req.body);
      const subject = await this.service.createSubject(token, input);
      res.status(201).json({ subject });
    } catch (error) {
      next(error);
    }
  };

  updateSubject = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      const input = updateSubjectSchema.parse(req.body);
      const subject = await this.service.updateSubject(token, id, input);
      res.status(200).json({ subject });
    } catch (error) {
      next(error);
    }
  };

  reorderSubjects = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const { items } = reorderNodesSchema.parse(req.body);
      await this.service.reorderSubjects(token, items);
      res.status(200).json({ updated: true });
    } catch (error) {
      next(error);
    }
  };

  deleteSubject = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      await this.service.deleteSubject(token, id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  createTopic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const input = createTopicSchema.parse(req.body);
      const topic = await this.service.createTopic(token, input);
      res.status(201).json({ topic });
    } catch (error) {
      next(error);
    }
  };

  updateTopic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      const input = updateTopicSchema.parse(req.body);
      const topic = await this.service.updateTopic(token, id, input);
      res.status(200).json({ topic });
    } catch (error) {
      next(error);
    }
  };

  reorderTopics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const { items } = reorderNodesSchema.parse(req.body);
      await this.service.reorderTopics(token, items);
      res.status(200).json({ updated: true });
    } catch (error) {
      next(error);
    }
  };

  deleteTopic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      await this.service.deleteTopic(token, id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  upsertSyllabus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const input = upsertSyllabusSchema.parse(req.body);
      const syllabus = await this.service.upsertSyllabus(token, input);
      res.status(200).json({ syllabus });
    } catch (error) {
      next(error);
    }
  };

  deleteSyllabus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = requireAccessToken(req);
      const id = uuidParamSchema.parse(req.params.id);
      await this.service.deleteSyllabus(token, id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
