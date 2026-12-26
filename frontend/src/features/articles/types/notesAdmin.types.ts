import type { NoteBlock } from './articles.types';

/** Mirrors the DTOs in backend/src/modules/articles/articles.types.ts. */
export type NoteStatus = 'draft' | 'published';

export interface NoteListItem {
  topic_id: string;
  one_line_summary: string;
  importance: number;
  status: NoteStatus;
  updated_at: string;
}

export interface StoredNote extends NoteListItem {
  id: string;
  blocks: NoteBlock[];
}

export interface TopicNoteForEditing {
  topic: { id: string; name_bn: string };
  article: StoredNote | null;
}

export interface SaveNotePayload {
  summary: string;
  importance: number;
  status: NoteStatus;
  blocks: NoteBlock[];
  /** Version the writer started from, so that nobody's newer text is overwritten. */
  base_updated_at: string | null;
}

export interface NoteDraft {
  summary: string;
  blocks: NoteBlock[];
  question_count: number;
}

export type EntryStatus = 'new' | 'same' | 'conflict' | 'similar';
export type EntryDecision = 'skip' | 'add' | 'replace';

export interface ComparedEntry {
  id: string;
  text: string;
  status: EntryStatus;
  match: { id: string; text: string } | null;
}

export interface NoteComparison {
  existing: StoredNote | null;
  entries: ComparedEntry[];
}

export interface CompareNoteArgs {
  topicId: string;
  title: string;
  blocks: NoteBlock[];
}

export type ExistingNoteChoice =
  | { mode: 'merge'; base_updated_at: string; decisions: Record<string, EntryDecision> }
  | { mode: 'replace'; base_updated_at: string };
