import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { DedupeRepository } from './dedupe.repository.js';
import type { DuplicateCursor, DuplicatePageDto, PairDecision } from './dedupe.types.js';

const PAGE_SIZE = 20;

export class DedupeService {
  constructor(
    private readonly repositoryFor = (accessToken: string) =>
      new DedupeRepository(createUserSupabaseClient(accessToken))
  ) {}

  async listPending(actor: Actor, cursor: DuplicateCursor | null): Promise<DuplicatePageDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const rows = await repository.listPending(PAGE_SIZE + 1, cursor);
    const events = rows.slice(0, PAGE_SIZE);
    const questions = await repository.getQuestions(
      events.flatMap((e) => [e.question_id, e.candidate_question_id])
    );
    const last = events.at(-1);
    return {
      items: events.flatMap(({ question_id, candidate_question_id, ...event }) => {
        const question = questions.get(question_id);
        const existing = questions.get(candidate_question_id);
        return question && existing ? [{ ...event, question, existing }] : [];
      }),
      nextCursor:
        rows.length > PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
    };
  }

  async decide(actor: Actor, eventId: string, decision: PairDecision): Promise<void> {
    const repository = this.repositoryFor(actor.accessToken);
    if (decision === 'same_question') {
      await repository.merge(eventId);
      return;
    }
    const pair = await repository.keepBoth(eventId, actor.userId, decision);
    if (decision === 'related') {
      const existing = (await repository.getQuestions([pair.candidate_question_id])).get(
        pair.candidate_question_id
      );
      if (existing) {
        await repository.addRelations(pair.question_id, [
          { ...existing, similarity: pair.similarity },
        ]);
      }
    }
  }
}
