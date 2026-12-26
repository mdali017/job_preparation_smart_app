export interface ProgressRow {
  id: string;
  name_bn: string;
  answered: number;
  correct: number;
}

/** What the database function `learner_totals` returns (migration 0019). */
export interface LearnerTotals {
  today: number;
  answered: number;
  distinct_questions: number;
  /** Finished tests, and the questions and right answers in them. */
  tests: number;
  test_questions: number;
  test_correct: number;
}

/** One Dhaka day from the database function `daily_activity` (migration 0020). */
export interface DayActivity {
  /** YYYY-MM-DD */
  day: string;
  answered: number;
  correct: number;
}

/** What the database function `progress_report` returns (migration 0016). */
export interface ProgressReport {
  answered: number;
  correct: number;
  distinct_questions: number;
  subjects: ProgressRow[];
  topics: Array<ProgressRow & { subject_id: string }>;
  /** Oldest first; `ago` 0 is the last seven days. */
  weeks: Array<{ ago: number; answered: number; correct: number }>;
  mistakes: number;
  repeated_total: number;
  repeated_correct: number;
}
