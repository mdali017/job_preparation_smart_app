import { handleAsActor } from '../../core/http/actorHandler.js';
import { createTestSchema, testRequestSchema } from './tests.schema.js';
import { TestsService } from './tests.service.js';

export class TestsController {
  constructor(private readonly service = new TestsService()) {}

  preview = handleAsActor(async (req, actor) => ({
    body: await this.service.preview(actor, testRequestSchema.parse(req.body)),
  }));

  create = handleAsActor(async (req, actor) => ({
    status: 201,
    body: await this.service.create(actor, createTestSchema.parse(req.body)),
  }));
}
