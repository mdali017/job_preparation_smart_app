import { handleAsActor } from '../../core/http/actorHandler.js';
import { decidePairSchema, eventIdSchema, listDuplicatesQuerySchema } from './dedupe.schema.js';
import { DedupeService } from './dedupe.service.js';

export class DedupeController {
  constructor(private readonly service = new DedupeService()) {}

  list = handleAsActor(async (req, actor) => {
    const { cursorCreatedAt, cursorId } = listDuplicatesQuerySchema.parse(req.query);
    const cursor = cursorCreatedAt && cursorId ? { createdAt: cursorCreatedAt, id: cursorId } : null;
    return { body: await this.service.listPending(actor, cursor) };
  });

  decide = handleAsActor(async (req, actor) => {
    const { decision } = decidePairSchema.parse(req.body);
    await this.service.decide(actor, eventIdSchema.parse(req.params.eventId), decision);
    return { body: { ok: true } };
  });
}
