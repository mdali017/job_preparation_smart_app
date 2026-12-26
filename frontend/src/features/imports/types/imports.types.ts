import type { NoteBlock } from '@/features/articles/types/articles.types';
import type { ExistingNoteChoice } from '@/features/articles/types/notesAdmin.types';
import type {
  DedupeDecision,
  DedupeMatchType,
  ImportPageStatus,
  ImportStatus,
  OptionKey,
  QuestionStatus,
} from '@/types/database.types';

/** Mirrors the DTOs in backend/src/modules/imports/imports.types.ts. */
export type ImportSourceType = 'question_paper' | 'book_page';

export interface ImportRow {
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
  created_at: string;
}

export interface ImportPage {
  id: string;
  page_no: number;
  image_url: string | null;
  original_name: string | null;
  status: ImportPageStatus;
  extraction_method: 'gemini' | 'paste' | null;
  printed_page_no: number | null;
  issues: string[];
  error_message: string | null;
}

export interface NoteSection {
  id: string;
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

export interface ImportQuestion {
  id: string;
  subject_id: string | null;
  topic_id: string | null;
  question_text: string;
  options: [string, string, string, string];
  correct_option: OptionKey | null;
  explanation: string | null;
  status: QuestionStatus;
  confidence: number | null;
  needs_duplicate_review: boolean;
  conflict_with_question_id: string | null;
  source_page_no: number | null;
  source_q_no: number | null;
}

export interface ImportAppearance {
  id: string;
  question_id: string;
  exam_id: string | null;
  exam_edition_id: string | null;
  source_label: string | null;
  year: number | null;
  question_number: number | null;
}

export interface DedupeEvent {
  id: string;
  question_id: string;
  candidate_question_id: string | null;
  match_type: DedupeMatchType;
  similarity: number;
  decision: DedupeDecision;
  source_page_no: number | null;
  source_q_no: number | null;
  /** Exam names the AI read for a question that is already published; an editor decides. */
  proposed_appearances: Array<Omit<ImportAppearance, 'id' | 'question_id'>> | null;
}

export interface ImportDetail {
  import: ImportRow;
  pages: ImportPage[];
  sections: NoteSection[];
  questions: ImportQuestion[];
  appearances: ImportAppearance[];
  dedupe_events: DedupeEvent[];
  matched_questions: ImportQuestion[];
}

export interface ImportCursor {
  createdAt: string;
  id: string;
}

export interface ImportList {
  items: ImportRow[];
  nextCursor: ImportCursor | null;
}

export interface ImportSetup {
  gemini_configured: boolean;
  gemini_model: string;
  prompts: Record<ImportSourceType, string>;
}

export interface CreateImportPayload {
  id: string;
  source_type: ImportSourceType;
  title: string;
  exam_id: string | null;
  edition_number: number | null;
  year: number | null;
  default_subject_id: string | null;
  default_topic_id: string | null;
  pages: Array<{ image_path: string; original_name: string }>;
}

export interface ReviewQuestionPayload {
  action: 'save' | 'publish' | 'archive';
  subject_id: string | null;
  topic_id: string | null;
  question_text: string;
  options: [string, string, string, string];
  correct_option: OptionKey | null;
  explanation: string | null;
}

export interface ReviewSectionPayload {
  title_bn: string;
  summary: string;
  importance: number;
  topic_id: string | null;
  blocks: NoteBlock[];
}

export interface ApproveSectionPayload extends ReviewSectionPayload {
  /** Needed only when the topic already has a note. */
  existing_note: ExistingNoteChoice | null;
}
