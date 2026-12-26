import type { NoteBlock } from './articles.schema.js';
import type { ComparedEntry } from './noteComparison.js';

export type ArticleStatus = 'draft' | 'published';

export interface ArticleDto {
  id: string;
  topic_id: string;
  one_line_summary: string;
  blocks: NoteBlock[];
  importance: number;
  status: ArticleStatus;
  updated_at: string;
}

/** One row of the admin list; the note itself is loaded when it is opened. */
export type ArticleListItem = Omit<ArticleDto, 'id' | 'blocks'>;

export interface TopicNoteDto {
  topic: { id: string; name_bn: string };
  article: ArticleDto | null;
}

export interface NoteComparisonDto {
  /** The note the topic already has; null when the section would start it. */
  existing: ArticleDto | null;
  entries: ComparedEntry[];
}

/** A published question of the topic: the only facts an AI draft may use. */
export interface DraftSource {
  question_text: string;
  answer: string;
  explanation: string | null;
  exam_count: number;
}

export interface NoteDraftDto {
  summary: string;
  blocks: NoteBlock[];
  question_count: number;
}

export interface ApprovedNoteSection {
  topic_id: string;
  title: string;
  summary: string;
  importance: number;
  blocks: NoteBlock[];
}

export interface ArticleValues {
  one_line_summary: string;
  blocks: NoteBlock[];
  importance: number;
  status: ArticleStatus;
}
