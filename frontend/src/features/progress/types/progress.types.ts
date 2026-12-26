export interface ProgressRow {
  id: string;
  name_bn: string;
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
