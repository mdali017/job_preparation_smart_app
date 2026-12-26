import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../core/errors/AppError.js';
import { databaseError } from '../../core/errors/databaseError.js';
import type { PlanFilter } from '../focus-plans/index.js';
import type { PoolQuestion, TaskAnswer, TaskRow } from './daily-tasks.types.js';

const TASK_COLUMNS = 'id, task_date, study_plan_id, question_ids, is_completed';
/** Longer streaks than this are shown as this many days. */
const MAX_STREAK_ROWS = 400;

function check(error: PostgrestError | null): void {
  if (error) throw databaseError(error);
}

/** Uses the learner's own client, so row level security limits it to their tasks. */
export class DailyTasksRepository {
  constructor(private readonly db: SupabaseClient) {}

  async listTasks(days: readonly string[]): Promise<TaskRow[]> {
    const { data, error } = await this.db
      .from('daily_tasks')
      .select(TASK_COLUMNS)
      .in('task_date', [...days]);
    check(error);
    return (data ?? []) as TaskRow[];
  }

  /** Two tabs opening at once still make one task: the second insert is ignored. */
  async createTask(
    userId: string,
    day: string,
    questionIds: readonly string[],
    planId: string | null
  ): Promise<TaskRow> {
    const { error } = await this.db.from('daily_tasks').upsert(
      { user_id: userId, task_date: day, question_ids: questionIds, study_plan_id: planId },
      { onConflict: 'user_id,task_date', ignoreDuplicates: true }
    );
    check(error);
    const task = (await this.listTasks([day]))[0];
    if (!task) throw new AppError('আজকের টাস্ক তৈরি করা যায়নি', 500, 'INTERNAL_ERROR');
    return task;
  }

  async listAnswers(taskIds: readonly string[]): Promise<Map<string, TaskAnswer[]>> {
    if (taskIds.length === 0) return new Map();
    const { data, error } = await this.db
      .from('attempts')
      .select('source_ref_id, question_id, selected_option, is_correct')
      .eq('source', 'daily_task')
      .in('source_ref_id', [...taskIds]);
    check(error);
    const byTask = new Map<string, TaskAnswer[]>();
    for (const { source_ref_id, ...answer } of data ?? []) {
      byTask.set(source_ref_id, [...(byTask.get(source_ref_id) ?? []), answer as TaskAnswer]);
    }
    return byTask;
  }

  async listFinished(): Promise<Array<{ task_date: string; completed_at: string | null }>> {
    const { data, error } = await this.db
      .from('daily_tasks')
      .select('task_date, completed_at')
      .eq('is_completed', true)
      .order('task_date', { ascending: false })
      .limit(MAX_STREAK_ROWS);
    check(error);
    return data ?? [];
  }

  async getGoal(userId: string): Promise<{ target_exam: string | null; daily_goal: number }> {
    const { data, error } = await this.db
      .from('profiles')
      .select('target_exam, daily_goal')
      .eq('id', userId)
      .single();
    check(error);
    return data as { target_exam: string | null; daily_goal: number };
  }

  /** Questions per subject in the exam, or marks where no question count is set. */
  async getSyllabusWeights(examSlug: string): Promise<Map<string, number>> {
    const { data, error } = await this.db
      .from('exam_syllabi')
      .select('subject_id, question_count, marks, exams!inner(slug)')
      .eq('exams.slug', examSlug);
    check(error);
    return new Map(
      (data ?? []).map((row) => [
        row.subject_id as string,
        Number(row.question_count) || Number(row.marks) || 0,
      ])
    );
  }

  async listPool(filter: PlanFilter | null): Promise<PoolQuestion[]> {
    const { data, error } = await this.db.rpc('study_question_pool', {
      p_subject_ids: filter?.subject_ids ?? null,
      p_topic_ids: filter?.topic_ids ?? null,
      p_only_repeated: filter?.only_repeated ?? false,
    });
    check(error);
    return (data ?? []) as PoolQuestion[];
  }

  async listDueMistakes(days: readonly string[], filter: PlanFilter | null): Promise<string[]> {
    const { data, error } = await this.db.rpc('due_mistakes', {
      p_days: [...days],
      p_subject_ids: filter?.subject_ids ?? null,
      p_topic_ids: filter?.topic_ids ?? null,
      p_only_repeated: filter?.only_repeated ?? false,
    });
    check(error);
    return (data ?? []) as string[];
  }
}
