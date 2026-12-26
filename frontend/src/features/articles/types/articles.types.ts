export const TEXT_MARKS = [
  'bold',
  'italic',
  'underline',
  'highlight',
  'superscript',
  'subscript',
] as const;
export type TextMark = (typeof TEXT_MARKS)[number];

export interface TextRun {
  text: string;
  marks: TextMark[];
}

/** Plain text stays a string; text with bold, highlight and so on is a list of runs. */
export type RichText = string | TextRun[];

interface BlockBase {
  /** A doubt raised while reading the source. Notes with one left cannot be published. */
  check_note: string | null;
}

export interface FactItem {
  label: RichText;
  value: RichText;
}

export interface TimelineItem {
  when: RichText;
  title: RichText;
  detail: RichText | null;
}

export type CalloutTone = 'important' | 'note' | 'warning';

/**
 * Mirrors `noteBlockSchema` in backend/src/modules/articles/articles.schema.ts.
 * Optional fields are missing from blocks saved before they existed.
 */
export type NoteBlock =
  | (BlockBase & { type: 'heading'; level?: 1 | 2; align?: 'center' | null; text: RichText })
  | (BlockBase & { type: 'paragraph'; align?: 'center' | null; text: RichText })
  | (BlockBase & { type: 'facts'; title: string | null; items: FactItem[] })
  | (BlockBase & { type: 'bullets'; title: string | null; ordered?: boolean; items: RichText[] })
  | (BlockBase & { type: 'timeline'; title: string | null; items: TimelineItem[] })
  | (BlockBase & { type: 'table'; title: string | null; columns: RichText[]; rows: RichText[][] })
  | (BlockBase & { type: 'callout'; tone: CalloutTone; text: RichText })
  | (BlockBase & { type: 'quote'; text: RichText; by: string | null });

