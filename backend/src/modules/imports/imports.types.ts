import type { NoteBlock } from '../articles/index.js';
import type { OptionKey, QuestionStatus } from '../questions/index.js';
import type { PageExtraction } from './imports.schema.js';

export type ImportSourceType = 'question_paper' | 'book_page';
export type ImportStatus = 'uploaded' | 'processing' | 'review' | 'done' | 'failed';
export type ImportPageStatus = 'pending' | 'processing' | 'done' | 'failed';
export type ExtractionMethod = 'gemini' | 'paste';

export interface ImportDto {
  id: string;
  source_type: ImportSourceType;
  title: string | null;
  exam_id: string | null;
  exam_edition_id: string | null;
  edition_number: number | null;
  year: number | null;
  default_subject_id: string | null;
  default_topic_id: string | null;
  status: ImportStatus;
  total_pages: number;
  done_pages: number;
  failed_pages: number;
  paused_until: string | null;
  error_message: string | null;
  token_usage: { input?: number; output?: number };
  uploaded_by: string | null;
  created_at: string;
}

export interface LooseAnswer {
  q_no: number;
  option: OptionKey;
  printed_page_no: number | null;
}

export interface ImportPageDto {
  id: string;
  import_id: string;
  page_no: number;
  image_path: string;
  original_name: string | null;
  page_type: string | null;
  status: ImportPageStatus;
  extraction_method: ExtractionMethod | null;
  printed_page_no: number | null;
  loose_answers: LooseAnswer[];
  issues: string[];
  error_message: string | null;
  /** How often reading was put off because the AI service was busy. */
  retry_count: number;
}

export interface ImportPageWithOutput extends ImportPageDto {
  raw_output: PageExtraction | null;
}

export interface ImportQuestionDto {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  question_text: string;
  options: [string, string, string, string];
  correct_option: OptionKey | null;
  explanation: string | null;
  status: QuestionStatus;
  answer_verified: boolean;
  confidence: number | null;
  needs_duplicate_review: boolean;
  conflict_with_question_id: string | null;
  source_page_no: number | null;
  source_q_no: number | null;
}

export interface AppearanceRow {
  id: string;
  question_id: string;
  exam_id: string | null;
  exam_edition_id: string | null;
  exam_key: string | null;
  source_label: string | null;
  year: number | null;
  question_number: number | null;
}

export type AppearanceDraft = Omit<AppearanceRow, 'id' | 'question_id'>;

export interface NoteSectionDto {
  id: string;
  import_id: string;
  page_no: number;
  order_no: number;
  title_bn: string;
  title_en: string | null;
  importance: number;
  summary: string;
  blocks: NoteBlock[];
  topic_id: string | null;
  status: 'draft' | 'approved' | 'rejected';
}

export interface DedupeEventDto {
  id: string;
  question_id: string;
  candidate_question_id: string | null;
  match_type: 'exact' | 'semantic';
  similarity: number;
  decision: 'pending' | 'same_question' | 'different_question' | 'related';
  source_page_no: number | null;
  source_q_no: number | null;
  /** Exam names the AI read for a question that is already published; an editor decides. */
  proposed_appearances: AppearanceDraft[] | null;
}

export interface ImportDetailDto {
  import: ImportDto;
  pages: Array<ImportPageDto & { image_url: string | null }>;
  sections: NoteSectionDto[];
  questions: ImportQuestionDto[];
  appearances: AppearanceRow[];
  dedupe_events: DedupeEventDto[];
  /** Questions from elsewhere in the bank that this import was matched against. */
  matched_questions: ImportQuestionDto[];
}

export interface TaxonomyLookup {
  exams: Array<{ id: string; slug: string; name_bn: string; name_en: string | null }>;
  editions: Array<{ id: string; exam_id: string; edition_number: number | null; year: number | null }>;
  topics: Array<{ id: string; subject_id: string; name_bn: string; name_en: string | null }>;
}
