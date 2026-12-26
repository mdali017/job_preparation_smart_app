import { handleAsActor } from '../../core/http/actorHandler.js';
import {
  changeStatusSchema,
  createPlanSchema,
  planIdSchema,
  planRequestSchema,
} from './focus-plans.schema.js';
import { FocusPlansService } from './focus-plans.service.js';

export class FocusPlansController {
  constructor(private readonly service = new FocusPlansService()) {}

  list = handleAsActor(async (_req, actor) => ({ body: await this.service.list(actor) }));

  weakTopics = handleAsActor(async (_req, actor) => ({
    body: await this.service.listWeakTopics(actor),
  }));

  availability = handleAsActor(async (req, actor) => ({
    body: await this.service.checkAvailability(actor, planRequestSchema.parse(req.body)),
  }));

  create = handleAsActor(async (req, actor) => ({
    status: 201,
    body: await this.service.create(actor, createPlanSchema.parse(req.body)),
  }));

  getDetail = handleAsActor(async (req, actor) => ({
    body: await this.service.getDetail(actor, planIdSchema.parse(req.params.id)),
  }));

  changeStatus = handleAsActor(async (req, actor) => ({
    body: await this.service.changeStatus(
      actor,
      planIdSchema.parse(req.params.id),
      changeStatusSchema.parse(req.body).status
    ),
  }));
}
