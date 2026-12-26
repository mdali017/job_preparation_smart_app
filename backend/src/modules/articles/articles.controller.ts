import { z } from 'zod';
import { handleAsActor } from '../../core/http/actorHandler.js';
import { compareNoteSchema, saveNoteSchema } from './articles.schema.js';
import { ArticlesService } from './articles.service.js';

const topicIdSchema = z.guid('অবৈধ আইডি');

export class ArticlesController {
  constructor(private readonly service = new ArticlesService()) {}

  list = handleAsActor(async (_req, actor) => ({ body: await this.service.list(actor) }));

  getTopicNote = handleAsActor(async (req, actor) => ({
    body: await this.service.getTopicNote(actor, topicIdSchema.parse(req.params.topicId)),
  }));

  save = handleAsActor(async (req, actor) => ({
    body: await this.service.save(
      actor,
      topicIdSchema.parse(req.params.topicId),
      saveNoteSchema.parse(req.body)
    ),
  }));

  draft = handleAsActor(async (req, actor) => ({
    body: await this.service.draft(actor, topicIdSchema.parse(req.params.topicId)),
  }));

  compare = handleAsActor(async (req, actor) => ({
    body: await this.service.compare(
      actor,
      topicIdSchema.parse(req.params.topicId),
      compareNoteSchema.parse(req.body)
    ),
  }));
}
