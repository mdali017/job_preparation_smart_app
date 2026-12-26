import { handleAsActor } from '../../core/http/actorHandler.js';
import { DailyTasksService } from './daily-tasks.service.js';

export class DailyTasksController {
  constructor(private readonly service = new DailyTasksService()) {}

  today = handleAsActor(async (_req, actor) => ({ body: await this.service.getToday(actor) }));
}
