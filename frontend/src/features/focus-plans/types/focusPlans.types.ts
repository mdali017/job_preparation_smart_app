import type { StudyPlanStatus, StudyPlanType } from '@/types/database.types';

/** Mirrors backend/src/modules/focus-plans/focus-plans.types.ts. */
export interface FocusPlan {
  id: string;
  title: string;
  plan_type: StudyPlanType;
  total_days: number;
  questions_per_day: number;
  allow_repeats: boolean;
  status: StudyPlanStatus;
  started_at: string;
  ends_at: string | null;
}

export interface PlanRequest {
  plan_type: StudyPlanType;
  subject_ids: string[];
  topic_ids: string[];
  total_days: number;
  questions_per_day: number;
}

export interface PlanAvailability {
  available: number;
  total: number;
  needed: number;
  enough: boolean;
  fitting_days: number | null;
  fitting_per_day: number | null;
}

export interface WeakTopic {
  topic_id: string;
  name_bn: string;
  attempt_count: number;
  accuracy: number;
}

export interface FocusPlanDetail {
  plan: FocusPlan;
  days: Array<{
    task_date: string;
    question_count: number;
    answered: number;
    correct: number;
    is_completed: boolean;
  }>;
  summary: {
    average_score: number | null;
    improvement: number | null;
    weakest_topics: Array<{ topic_id: string; name_bn: string; accuracy: number }>;
  };
}

export const PLAN_STATUS_LABEL: Record<StudyPlanStatus, string> = {
  active: 'চলছে',
  paused: 'থামানো আছে',
  completed: 'শেষ হয়েছে',
  cancelled: 'বাতিল',
};
