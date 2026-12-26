import type {
  ExplanationSource,
  OptionKey,
  QuestionDifficulty,
  TestMode,
  TestStatus,
} from '@/types/database.types';

export type TestSource = 'all' | 'repeated' | 'mistakes' | 'unseen' | 'edition';

/** Mirrors backend/src/modules/tests/tests.schema.ts. */
export const TEST_MODE_LABEL: Record<TestMode, string> = {
  exam: 'পরীক্ষার মতো',
  practice: 'অনুশীলন',
};

export interface TestRequest {
  exam_ids: string[];
  by_syllabus: boolean;
  subject_ids: string[];
  topic_ids: string[];
  question_count: number;
  source: TestSource;
  edition_id: string | null;
  difficulty: QuestionDifficulty | null;
}

export interface CreateTestPayload {
  request: TestRequest;
  mode: TestMode;
  /** Minutes, 36 seconds per question, or no limit. */
  duration: 'auto' | number | null;
  negative_marking: 0 | 0.25 | 0.5;
  accept_fewer: boolean;
}

export interface TestPreview {
  matching: number;
  will_have: number;
  shares: Array<{ subject_id: string; name_bn: string; wanted: number; available: number }>;
}

export interface Breakdown {
  id: string;
  name_bn: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
}

export interface TestResult {
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  skipped_count: number;
  negative_marks: number;
  final_score: number;
  time_spent_seconds: number;
  subject_breakdown: Breakdown[];
  topic_breakdown: Breakdown[];
}

export interface TestItem {
  order_no: number;
  question_id: string;
  selected_option: OptionKey | null;
  marked: boolean;
  updated_at: string | null;
  /** Null while the answer must stay hidden. */
  is_correct: boolean | null;
}

export interface TestState {
  id: string;
  title: string;
  mode: TestMode;
  status: TestStatus;
  total_questions: number;
  negative_marking: number;
  tab_switch_count: number;
  started_at: string;
  ends_at: string | null;
  server_now: string;
  items: TestItem[];
  result: TestResult | null;
}

export interface TestQuestion {
  order_no: number;
  question_id: string;
  topic_id: string | null;
  passage: string | null;
  question_text: string;
  options: string[];
  correct_option: OptionKey | null;
  explanation: string | null;
  explanation_source: ExplanationSource | null;
}

export interface TestListItem {
  id: string;
  title: string;
  mode: TestMode;
  status: TestStatus;
  total_questions: number;
  created_at: string;
  final_score: number | null;
}
