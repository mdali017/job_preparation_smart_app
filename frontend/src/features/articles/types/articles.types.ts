interface BlockBase {
  /** A doubt raised while reading the source. Notes with one left cannot be published. */
  check_note: string | null;
}

export interface FactItem {
  label: string;
  value: string;
}

export interface TimelineItem {
  when: string;
  title: string;
  detail: string | null;
}

/** Mirrors `noteBlockSchema` in backend/src/modules/articles/articles.schema.ts. */
export type NoteBlock =
  | (BlockBase & { type: 'heading'; text: string })
  | (BlockBase & { type: 'facts'; title: string | null; items: FactItem[] })
  | (BlockBase & { type: 'bullets'; title: string | null; items: string[] })
  | (BlockBase & { type: 'timeline'; title: string | null; items: TimelineItem[] })
  | (BlockBase & { type: 'table'; title: string | null; columns: string[]; rows: string[][] })
  | (BlockBase & { type: 'callout'; tone: 'important' | 'note' | 'warning'; text: string })
  | (BlockBase & { type: 'quote'; text: string; by: string | null });

export type NoteBlockType = NoteBlock['type'];

/** A published question as a learner may see it before answering. */
export interface TopicQuestion {
  id: string;
  passage: string | null;
  question_text: string;
  options: string[];
  /** How many different exams asked it. */
  repeat_count: number;
  exams: string[];
}
