import type { OptionKey } from '@/types/database.types';

/** Mirrors backend/src/modules/daily-tasks/daily-tasks.types.ts. */
export interface DailyTask {
  id: string;
  task_date: string;
  study_plan_id: string | null;
  question_ids: string[];
  is_completed: boolean;
  answers: Array<{ question_id: string; selected_option: OptionKey; is_correct: boolean }>;
}

export interface Today {
  today: string;
  task: DailyTask | null;
  missed: DailyTask | null;
  streak: number;
  plan: { id: string; title: string; day: number; total_days: number } | null;
}
