import type { OptionKey, QuestionStatus } from '@/types/database.types';

/** Mirrors backend/src/modules/dedupe/dedupe.types.ts. */
export interface DuplicateQuestion {
  id: string;
  question_text: string;
  options: string[];
  correct_option: OptionKey | null;
  status: QuestionStatus;
  exams: Array<{
    exam_id: string | null;
    exam_edition_id: string | null;
    source_label: string | null;
    year: number | null;
  }>;
}

export interface DuplicatePair {
  id: string;
  similarity: number;
  question: DuplicateQuestion;
  existing: DuplicateQuestion;
}

export interface DuplicateCursor {
  createdAt: string;
  id: string;
}

export interface DuplicatePage {
  items: DuplicatePair[];
  nextCursor: DuplicateCursor | null;
}

export type PairDecision = 'same_question' | 'different_question' | 'related';
