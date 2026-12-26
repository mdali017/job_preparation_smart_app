import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../core/errors/AppError.js';
import { databaseError } from '../../core/errors/databaseError.js';
import type {
  PlanDay,
  PlanDto,
  PlanFilter,
  PlanStatus,
  PlanTopic,
  WeakTopic,
} from './focus-plans.types.js';

const COLUMNS =
  'id, title, plan_type, filter_config, total_days, questions_per_day, allow_repeats, status, started_at, ends_at';
const UNIQUE_VIOLATION = '23505';

function check(error: PostgrestError | null): void {
  if (error?.code === UNIQUE_VIOLATION) {
    throw new AppError(
      'আপনার একটি প্ল্যান চলছে। নতুনটি শুরু করতে আগে সেটি থামান বা শেষ করুন।',
      409,
      'CONFLICT'
    );
  }
  if (error) throw databaseError(error);
}

/** Uses the learner's own client, so row level security limits it to their plans. */
export class FocusPlansRepository {
  constructor(private readonly db: SupabaseClient) {}

  async list(): Promise<PlanDto[]> {
    const { data, error } = await this.db
      .from('study_plans')
      .select(COLUMNS)
      .order('created_at', { ascending: false })
      .limit(50);
    check(error);
    return (data ?? []) as PlanDto[];
  }

  async get(id: string): Promise<PlanDto> {
    const { data, error } = await this.db
      .from('study_plans')
      .select(COLUMNS)
      .eq('id', id)
      .maybeSingle();
    check(error);
    if (!data) throw new AppError('প্ল্যানটি পাওয়া যায়নি', 404, 'NOT_FOUND');
    return data as PlanDto;
  }

  async findActive(): Promise<PlanDto | null> {
    const { data, error } = await this.db
      .from('study_plans')
      .select(COLUMNS)
      .eq('status', 'active')
      .maybeSingle();
    check(error);
    return data as PlanDto | null;
  }

  async create(
    userId: string,
    values: Pick<
      PlanDto,
      'title' | 'plan_type' | 'filter_config' | 'total_days' | 'questions_per_day' | 'allow_repeats'
    >
  ): Promise<PlanDto> {
    const { data, error } = await this.db
      .from('study_plans')
      .insert({ ...values, user_id: userId, status: 'active' })
      .select(COLUMNS)
      .single();
    check(error);
    return data as PlanDto;
  }

  async setStatus(id: string, from: PlanStatus, to: PlanStatus): Promise<void> {
    const { error } = await this.db
      .from('study_plans')
      .update({
        status: to,
        ends_at: to === 'completed' || to === 'cancelled' ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .eq('status', from);
    check(error);
  }

  async countQuestions(filter: PlanFilter): Promise<{ total: number; fresh: number }> {
    const { data, error } = await this.db.rpc('count_study_questions', {
      p_subject_ids: filter.subject_ids,
      p_topic_ids: filter.topic_ids,
      p_only_repeated: filter.only_repeated,
    });
    check(error);
    return ((data ?? []) as Array<{ total: number; fresh: number }>)[0] ?? { total: 0, fresh: 0 };
  }

  async listWeakTopics(): Promise<WeakTopic[]> {
    const { data, error } = await this.db.rpc('my_weak_topics');
    check(error);
    return (data ?? []) as WeakTopic[];
  }

  async listNames(table: 'subjects' | 'topics', ids: readonly string[]): Promise<string[]> {
    const { data, error } = await this.db.from(table).select('name_bn').in('id', [...ids]);
    check(error);
    return (data ?? []).map((row) => row.name_bn as string);
  }

  async listDays(planId: string): Promise<PlanDay[]> {
    const { data, error } = await this.db.rpc('plan_days', { p_plan_id: planId });
    check(error);
    return (data ?? []) as PlanDay[];
  }

  async listTopics(planId: string): Promise<PlanTopic[]> {
    const { data, error } = await this.db.rpc('plan_topics', { p_plan_id: planId });
    check(error);
    return (data ?? []) as PlanTopic[];
  }
}
