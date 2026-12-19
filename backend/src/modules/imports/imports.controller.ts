import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/AppError.js';
import {
  createImportSchema,
  duplicateDecisionSchema,
  listImportsQuerySchema,
  pasteExtractionSchema,
  processImportSchema,
  publishPageSchema,
  reviewQuestionSchema,
  reviewSectionSchema,
} from './imports.schema.js';
import { ImportsService, type StaffActor } from './imports.service.js';

const idSchema = z.string().uuid('অবৈধ আইডি');
const pageNoSchema = z.coerce.number().int().min(1);

type Handler = (req: Request, actor: StaffActor) => Promise<{ status?: number; body: unknown }>;

/** Shared wrapper: signed-in actor in, JSON out, errors to the error middleware. */
function handle(handler: Handler) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authUser) throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
      const { status = 200, body } = await handler(req, {
        userId: req.authUser.id,
        accessToken: req.authUser.accessToken,
      });
      res.status(status).json(body);
    } catch (error) {
      next(error);
    }
  };
}

const OK = { ok: true };

export class ImportsController {
  constructor(private readonly service = new ImportsService()) {}

  setup = handle(async () => ({ body: this.service.getSetup() }));

  list = handle(async (req, actor) => ({
    body: await this.service.list(actor, listImportsQuerySchema.parse(req.query)),
  }));

  create = handle(async (req, actor) => ({
    status: 201,
    body: await this.service.create(actor, createImportSchema.parse(req.body)),
  }));

  getDetail = handle(async (req, actor) => ({
    body: await this.service.getDetail(actor, idSchema.parse(req.params.id)),
  }));

  process = handle(async (req, actor) => {
    const { page_no } = processImportSchema.parse(req.body ?? {});
    await this.service.process(actor, idSchema.parse(req.params.id), page_no);
    return { status: 202, body: OK };
  });

  paste = handle(async (req, actor) => {
    const { text } = pasteExtractionSchema.parse(req.body);
    const pageNo = pageNoSchema.parse(req.params.pageNo);
    await this.service.paste(actor, idSchema.parse(req.params.id), pageNo, text);
    return { body: OK };
  });

  publishMany = handle(async (req, actor) => {
    const { question_ids } = publishPageSchema.parse(req.body);
    return {
      body: await this.service.publishMany(actor, idSchema.parse(req.params.id), question_ids),
    };
  });

  reviewQuestion = handle(async (req, actor) => {
    await this.service.reviewQuestion(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.questionId),
      reviewQuestionSchema.parse(req.body)
    );
    return { body: OK };
  });

  decideDuplicate = handle(async (req, actor) => {
    await this.service.decideDuplicate(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.questionId),
      duplicateDecisionSchema.parse(req.body).decision
    );
    return { body: OK };
  });

  saveSection = handle(async (req, actor) => ({
    body: await this.service.saveSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId),
      reviewSectionSchema.parse(req.body)
    ),
  }));

  approveSection = handle(async (req, actor) => {
    await this.service.approveSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId),
      reviewSectionSchema.parse(req.body)
    );
    return { body: OK };
  });

  rejectSection = handle(async (req, actor) => {
    await this.service.rejectSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId)
    );
    return { body: OK };
  });
}
