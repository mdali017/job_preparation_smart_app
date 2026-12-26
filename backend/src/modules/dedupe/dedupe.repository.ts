import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../core/errors/AppError.js';
import { databaseError } from '../../core/errors/databaseError.js';
import type {
  ComparableQuestion,
  DedupeThresholds,
  DuplicateCursor,
  DuplicateQuestionDto,
  PairDecision,
  SimilarQuestion,
} from './dedupe.types.js';

const NOT_FOUND = 'P0002';

function check(error: PostgrestError | null): void {
  if (error) throw databaseError(error);
}

export interface PendingEvent {
  id: string;
  question_id: string;
  candidate_question_id: string;
  similarity: number;
  created_at: string;
}

/** Takes the editor's client for requests, or the service-role client in a worker. */
export class DedupeRepository {
  constructor(private readonly db: SupabaseClient) {}

  async getThresholds(): Promise<DedupeThresholds> {
    const { data, error } = await this.db
      .from('dedupe_config')
      .select('auto_link_threshold, related_threshold')
      .eq('id', 1)
      .single();
    check(error);
    return data as DedupeThresholds;
  }

  async findSimilar(
    embedding: readonly number[],
    threshold: number,
    excludeId: string | null = null
  ): Promise<SimilarQuestion[]> {
    const { data, error } = await this.db.rpc('find_similar_questions', {
      p_embedding: JSON.stringify(embedding),
      p_threshold: threshold,
      p_exclude_id: excludeId,
    });
    check(error);
    return (data ?? []) as SimilarQuestion[];
  }

  async listWithoutEmbedding(limit: number): Promise<Array<ComparableQuestion & { id: string }>> {
    const { data, error } = await this.db
      .from('questions')
      .select('id, question_text, options, correct_option')
      .is('embedding', null)
      .neq('status', 'archived')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(limit);
    check(error);
    return (data ?? []) as Array<ComparableQuestion & { id: string }>;
  }

  async saveEmbedding(questionId: string, embedding: readonly number[]): Promise<void> {
    const { error } = await this.db
      .from('questions')
      .update({ embedding: JSON.stringify(embedding) })
      .eq('id', questionId);
    check(error);
  }

  async addRelations(questionId: string, related: readonly SimilarQuestion[]): Promise<void> {
    if (related.length === 0) return;
    const { error } = await this.db.from('question_relations').upsert(
      related.map((r) => ({
        question_id: questionId,
        related_id: r.id,
        similarity: Number(r.similarity.toFixed(4)),
      })),
      { onConflict: 'question_id,related_id' }
    );
    check(error);
  }

  /** Every question this one was already compared with, decided or not. */
  async listComparedWith(questionId: string): Promise<Set<string>> {
    const { data, error } = await this.db
      .from('import_dedupe_events')
      .select('question_id, candidate_question_id')
      .or(`question_id.eq.${questionId},candidate_question_id.eq.${questionId}`);
    check(error);
    return new Set(
      (data ?? []).flatMap((row) => [row.question_id as string, row.candidate_question_id as string])
    );
  }

  async insertPending(questionId: string, existing: SimilarQuestion): Promise<void> {
    const { error } = await this.db.from('import_dedupe_events').insert({
      question_id: questionId,
      candidate_question_id: existing.id,
      match_type: 'semantic',
      similarity: Math.min(1, Number(existing.similarity.toFixed(4))),
      decision: 'pending',
    });
    check(error);
  }

  async listPending(limit: number, cursor: DuplicateCursor | null): Promise<PendingEvent[]> {
    let query = this.db
      .from('import_dedupe_events')
      .select('id, question_id, candidate_question_id, similarity, created_at')
      .eq('decision', 'pending')
      .not('candidate_question_id', 'is', null)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);
    if (cursor) {
      query = query.or(
        `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
      );
    }
    const { data, error } = await query;
    check(error);
    return (data ?? []) as PendingEvent[];
  }

  async getQuestions(ids: readonly string[]): Promise<Map<string, DuplicateQuestionDto>> {
    if (ids.length === 0) return new Map();
    const unique = [...new Set(ids)];
    const [questions, appearances] = await Promise.all([
      this.db
        .from('questions')
        .select('id, question_text, options, correct_option, status')
        .in('id', unique),
      this.db
        .from('question_appearances')
        .select('question_id, exam_id, exam_edition_id, source_label, year')
        .in('question_id', unique),
    ]);
    check(questions.error ?? appearances.error);
    return new Map(
      ((questions.data ?? []) as Array<Omit<DuplicateQuestionDto, 'exams'>>).map((q) => [
        q.id,
        {
          ...q,
          exams: (appearances.data ?? [])
            .filter((a) => a.question_id === q.id)
            .map(({ exam_id, exam_edition_id, source_label, year }) => ({
              exam_id,
              exam_edition_id,
              source_label,
              year,
            })),
        },
      ])
    );
  }

  async merge(eventId: string): Promise<void> {
    const { error } = await this.db.rpc('merge_duplicate_question', { p_event_id: eventId });
    if (error?.code === NOT_FOUND) throw alreadyDecided();
    check(error);
  }

  async keepBoth(
    eventId: string,
    userId: string,
    decision: Exclude<PairDecision, 'same_question'>
  ): Promise<PendingEvent> {
    const { data, error } = await this.db
      .from('import_dedupe_events')
      .update({ decision, decided_by: userId, decided_at: new Date().toISOString() })
      .eq('id', eventId)
      .eq('decision', 'pending')
      .select('id, question_id, candidate_question_id, similarity, created_at')
      .maybeSingle();
    check(error);
    if (!data) throw alreadyDecided();

    const { error: flagError } = await this.db
      .from('questions')
      .update({ needs_duplicate_review: false, conflict_with_question_id: null })
      .eq('id', data.question_id);
    check(flagError);
    return data as PendingEvent;
  }
}

function alreadyDecided(): AppError {
  return new AppError('এই জোড়ার সিদ্ধান্ত আগেই নেওয়া হয়েছে', 409, 'CONFLICT');
}
