import type { NoteBlock } from './articles.schema.js';

export type ArticleStatus = 'draft' | 'published';

export interface ArticleDto {
  id: string;
  topic_id: string;
  one_line_summary: string;
  blocks: NoteBlock[];
  importance: number;
  status: ArticleStatus;
}

export interface ApprovedNoteSection {
  topic_id: string;
  title: string;
  summary: string;
  importance: number;
  blocks: NoteBlock[];
}
