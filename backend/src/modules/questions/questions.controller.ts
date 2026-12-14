import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/AppError.js';
import { listQuestionsQuerySchema, saveQuestionSchema } from './questions.schema.js';
import { QuestionsService } from './questions.service.js';

const uuidParamSchema = z.string().uuid('অবৈধ প্রশ্ন আইডি');

function requireStaffAuth(req: Request): { userId: string; accessToken: string } {
  if (!req.authUser) {
    throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
  }
  return {
    userId: req.authUser.id,
    accessToken: req.authUser.accessToken,
  };
}

export class QuestionsController {
  constructor(private readonly service = new QuestionsService()) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { accessToken } = requireStaffAuth(req);
      const query = listQuestionsQuerySchema.parse(req.query);
      const result = await this.service.list(accessToken, query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getDetail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { accessToken } = requireStaffAuth(req);
      const id = uuidParamSchema.parse(req.params.id);
      const detail = await this.service.getDetail(accessToken, id);
      res.status(200).json(detail);
    } catch (error) {
      next(error);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId, accessToken } = requireStaffAuth(req);
      const input = saveQuestionSchema.parse(req.body);
      const detail = await this.service.create(accessToken, userId, input);
      res.status(201).json(detail);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId, accessToken } = requireStaffAuth(req);
      const id = uuidParamSchema.parse(req.params.id);
      const input = saveQuestionSchema.parse(req.body);
      const detail = await this.service.update(accessToken, userId, id, input);
      res.status(200).json(detail);
    } catch (error) {
      next(error);
    }
  };
}
