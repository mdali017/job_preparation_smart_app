import { z } from 'zod';
import { handleAsActor } from '../../core/http/actorHandler.js';
import {
  approveSectionSchema,
  createImportSchema,
  duplicateDecisionSchema,
  examNamesDecisionSchema,
  listImportsQuerySchema,
  pasteExtractionSchema,
  processImportSchema,
  publishPageSchema,
  reviewQuestionSchema,
  reviewSectionSchema,
} from './imports.schema.js';
import { ImportsService } from './imports.service.js';

const idSchema = z.guid('অবৈধ আইডি');
const pageNoSchema = z.coerce.number().int().min(1);

const OK = { ok: true };

export class ImportsController {
  constructor(private readonly service = new ImportsService()) {}

  setup = handleAsActor(async () => ({ body: this.service.getSetup() }));

  list = handleAsActor(async (req, actor) => ({
    body: await this.service.list(actor, listImportsQuerySchema.parse(req.query)),
  }));

  create = handleAsActor(async (req, actor) => ({
    status: 201,
    body: await this.service.create(actor, createImportSchema.parse(req.body)),
  }));

  getDetail = handleAsActor(async (req, actor) => ({
    body: await this.service.getDetail(actor, idSchema.parse(req.params.id)),
  }));

  process = handleAsActor(async (req, actor) => {
    const { page_no } = processImportSchema.parse(req.body ?? {});
    await this.service.process(actor, idSchema.parse(req.params.id), page_no);
    return { status: 202, body: OK };
  });

  paste = handleAsActor(async (req, actor) => {
    const { text } = pasteExtractionSchema.parse(req.body);
    const pageNo = pageNoSchema.parse(req.params.pageNo);
    await this.service.paste(actor, idSchema.parse(req.params.id), pageNo, text);
    return { body: OK };
  });

  publishMany = handleAsActor(async (req, actor) => {
    const { question_ids } = publishPageSchema.parse(req.body);
    return {
      body: await this.service.publishMany(actor, idSchema.parse(req.params.id), question_ids),
    };
  });

  reviewQuestion = handleAsActor(async (req, actor) => {
    await this.service.reviewQuestion(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.questionId),
      reviewQuestionSchema.parse(req.body)
    );
    return { body: OK };
  });

  decideDuplicate = handleAsActor(async (req, actor) => {
    await this.service.decideDuplicate(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.questionId),
      duplicateDecisionSchema.parse(req.body).decision
    );
    return { body: OK };
  });

  decideExamNames = handleAsActor(async (req, actor) => {
    await this.service.decideExamNames(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.eventId),
      examNamesDecisionSchema.parse(req.body).accept
    );
    return { body: OK };
  });

  saveSection = handleAsActor(async (req, actor) => ({
    body: await this.service.saveSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId),
      reviewSectionSchema.parse(req.body)
    ),
  }));

  approveSection = handleAsActor(async (req, actor) => {
    await this.service.approveSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId),
      approveSectionSchema.parse(req.body)
    );
    return { body: OK };
  });

  rejectSection = handleAsActor(async (req, actor) => {
    await this.service.rejectSection(
      actor,
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.sectionId)
    );
    return { body: OK };
  });
}
