export type PlanType = 'one_subject' | 'multi_subject' | 'topics' | 'weak_topics' | 'repeated_only';
export type PlanStatus = 'active' | 'paused' | 'completed' | 'cancelled';

/** Which questions a plan draws from. `null` means no limit. */
export interface PlanFilter {
  subject_ids: string[] | null;
  topic_ids: string[] | null;
  only_repeated: boolean;
}

export interface PlanDto {
  id: string;
  title: string;
  plan_type: PlanType;
  filter_config: PlanFilter;
  total_days: number;
  questions_per_day: number;
  allow_repeats: boolean;
  status: PlanStatus;
  started_at: string;
  ends_at: string | null;
}

export interface PlanAvailability {
  /** Questions not answered in the last 30 days. */
  available: number;
  total: number;
  needed: number;
  enough: boolean;
  /** The largest values that fit, or null when even the smallest plan would not. */
  fitting_days: number | null;
  fitting_per_day: number | null;
}

export interface PlanDay {
  task_date: string;
  question_count: number;
  answered: number;
  correct: number;
  is_completed: boolean;
}

export interface PlanTopic {
  topic_id: string;
  name_bn: string;
  answered: number;
  correct: number;
}

export interface WeakTopic {
  topic_id: string;
  subject_id: string;
  name_bn: string;
  attempt_count: number;
  accuracy: number;
}

export interface PlanSummary {
  /** Percent of answers that were right, or null before the first answer. */
  average_score: number | null;
  /** Score of the last finished day minus the first one, in percentage points. */
  improvement: number | null;
  weakest_topics: Array<{ topic_id: string; name_bn: string; accuracy: number }>;
}

export interface PlanDetailDto {
  plan: PlanDto;
  days: PlanDay[];
  summary: PlanSummary;
}
