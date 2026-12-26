import type { OptionKey, QuestionStatus } from '../questions/index.js';

export interface ComparableQuestion {
  question_text: string;
  options: readonly string[];
  correct_option: OptionKey | null;
}

export interface SimilarQuestion extends ComparableQuestion {
  id: string;
  similarity: number;
}

/** From the `dedupe_config` table, so they can be tuned without a code change. */
export interface DedupeThresholds {
  auto_link_threshold: number;
  related_threshold: number;
}

export type SemanticVerdict =
  | { kind: 'new' }
  /** Same question in other words, same options and answer. */
  | { kind: 'link'; candidate: SimilarQuestion }
  /** Almost the same meaning, but the options or the answer differ; an editor decides. */
  | { kind: 'review'; candidate: SimilarQuestion };

export interface SemanticFinding {
  embedding: number[];
  verdict: SemanticVerdict;
  /** Close in meaning, but a different question. */
  related: SimilarQuestion[];
}

export type PairDecision = 'same_question' | 'different_question' | 'related';

export interface DuplicateQuestionDto {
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

export interface DuplicatePairDto {
  id: string;
  similarity: number;
  created_at: string;
  /** The newer copy; `existing` is the one that stays after a merge. */
  question: DuplicateQuestionDto;
  existing: DuplicateQuestionDto;
}

export interface DuplicateCursor {
  createdAt: string;
  id: string;
}

export interface DuplicatePageDto {
  items: DuplicatePairDto[];
  nextCursor: DuplicateCursor | null;
}
