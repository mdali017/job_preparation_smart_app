import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../core/errors/AppError.js';
import { databaseError } from '../../core/errors/databaseError.js';
import type { SubjectWeight, TestFilter, TestMode } from './tests.types.js';

const TOO_MANY = '54000';

function check(error: PostgrestError | null): void {
  if (error?.code === TOO_MANY) {
    throw new AppError('আজ অনেকগুলো টেস্ট বানিয়েছেন। কাল আবার চেষ্টা করুন।', 429, 'TOO_MANY_REQUESTS');
  }
  if (error) throw databaseError(error);
}

const filterArgs = (filter: TestFilter) => ({
  p_subject_ids: filter.subject_ids,
  p_topic_ids: filter.topic_ids,
  p_source: filter.source,
  p_edition_id: filter.edition_id,
  p_difficulty: filter.difficulty,
});

/** The learner's client for requests, or the service-role client for the minute job. */
export class TestsRepository {
  constructor(private readonly db: SupabaseClient) {}

  async countBySubject(filter: TestFilter): Promise<Map<string, number>> {
    const { data, error } = await this.db.rpc('count_test_questions', filterArgs(filter));
    check(error);
    return new Map(
      ((data ?? []) as Array<{ subject_id: string; question_count: number }>).map((row) => [
        row.subject_id,
        row.question_count,
      ])
    );
  }

  async draw(filter: TestFilter): Promise<Array<{ question_id: string; subject_id: string }>> {
    const drawn: Array<{ question_id: string; subject_id: string }> = [];
    const subjects = filter.subject_ids ?? [...(await this.countBySubject(filter)).keys()];
    // The API returns at most 1000 rows a call, so subjects are drawn a few at a time.
    for (let start = 0; start < subjects.length; start += 4) {
      const { data, error } = await this.db.rpc('draw_test_questions', {
        ...filterArgs({ ...filter, subject_ids: subjects.slice(start, start + 4) }),
        p_per_subject: 200,
      });
      check(error);
      drawn.push(...((data ?? []) as typeof drawn));
    }
    return drawn;
  }

  /** Subjects of the exams with their weights added up, in syllabus order. */
  async getSyllabus(examIds: readonly string[]): Promise<SubjectWeight[]> {
    const [syllabus, subjects] = await Promise.all([
      this.db
        .from('exam_syllabi')
        .select('subject_id, question_count, marks')
        .in('exam_id', [...examIds])
        .order('sort_order', { ascending: true }),
      this.db.from('subjects').select('id, name_bn'),
    ]);
    check(syllabus.error ?? subjects.error);
    const names = new Map((subjects.data ?? []).map((s) => [s.id as string, s.name_bn as string]));
    const weights = new Map<string, SubjectWeight>();
    for (const row of syllabus.data ?? []) {
      const id = row.subject_id as string;
      const known = weights.get(id) ?? { subject_id: id, name_bn: names.get(id) ?? '', weight: 0 };
      known.weight += Number(row.question_count) || Number(row.marks) || 0;
      weights.set(id, known);
    }
    return [...weights.values()];
  }

  async listSubjectOrder(): Promise<string[]> {
    const { data, error } = await this.db
      .from('subjects')
      .select('id')
      .order('sort_order', { ascending: true });
    check(error);
    return (data ?? []).map((row) => row.id as string);
  }

  async listNames(
    table: 'exams' | 'exam_editions' | 'subjects' | 'topics',
    ids: readonly string[]
  ): Promise<string[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.db.from(table).select('name_bn').in('id', [...ids]);
    check(error);
    return (data ?? []).map((row) => row.name_bn as string);
  }

  async create(test: {
    title: string;
    mode: TestMode;
    questionIds: string[];
    durationSeconds: number | null;
    negativeMarking: number;
    config: object;
  }): Promise<string> {
    const { data, error } = await this.db.rpc('create_test', {
      p_title: test.title,
      p_mode: test.mode,
      p_question_ids: test.questionIds,
      p_duration_seconds: test.durationSeconds,
      p_negative_marking: test.negativeMarking,
      p_config: test.config,
    });
    check(error);
    return data as string;
  }

  async finishExpired(): Promise<number> {
    const { data, error } = await this.db.rpc('finish_expired_tests', {});
    check(error);
    return Number(data) || 0;
  }
}
