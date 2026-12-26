import type { OptionKey } from '../questions/index.js';

export interface PoolQuestion {
  question_id: string;
  subject_id: string;
  last_attempt_at: string | null;
}

export interface TaskRow {
  id: string;
  task_date: string;
  study_plan_id: string | null;
  question_ids: string[];
  is_completed: boolean;
}

export interface TaskAnswer {
  question_id: string;
  selected_option: OptionKey;
  is_correct: boolean;
}

export interface DailyTaskDto extends TaskRow {
  answers: TaskAnswer[];
}

export interface TodayDto {
  today: string;
  /** Null when there is no published question to ask yet. */
  task: DailyTaskDto | null;
  /** Yesterday's task, when it was left unfinished. Older ones are not brought back. */
  missed: DailyTaskDto | null;
  /** Days in a row with a task finished on its own day. */
  streak: number;
  plan: { id: string; title: string; day: number; total_days: number } | null;
}
