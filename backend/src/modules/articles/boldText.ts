import type { RichText } from './articles.schema.js';

/** Longer than this is a sentence, not a key term, and would drown the real ones. */
const MAX_BOLD_LENGTH = 60;
/** Block fields that are stored as plain text or are not text at all. */
const PLAIN_FIELDS = new Set(['type', 'tone', 'title', 'by', 'check_note', 'level', 'align', 'ordered']);

const BOLD = /\*\*(.+?)\*\*/gs;

export function withoutBoldMarks(value: string): string {
  return value.replace(BOLD, '$1');
}

/** "স্বাধীনতা **১৯৭১** সালে" → runs, or the same string when nothing is bold. */
export function boldToRuns(value: string): RichText {
  const runs = value
    .trim()
    .split(BOLD)
    .map((text, index) => ({
      text,
      marks: index % 2 === 1 && text.trim().length <= MAX_BOLD_LENGTH ? (['bold'] as 'bold'[]) : [],
    }))
    .filter((run) => run.text.length > 0);
  return runs.some((run) => run.marks.length > 0) ? runs : withoutBoldMarks(value);
}

function mapStrings(value: unknown, change: (text: string) => unknown): unknown {
  if (typeof value === 'string') return change(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, change));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, mapStrings(item, change)])
    );
  }
  return value;
}

/** One AI-written note block with its `**` marks turned into bold runs. */
export function readBoldBlock(block: unknown): unknown {
  if (typeof block !== 'object' || block === null) return block;
  return Object.fromEntries(
    Object.entries(block).map(([key, value]) => [
      key,
      mapStrings(value, PLAIN_FIELDS.has(key) ? withoutBoldMarks : boldToRuns),
    ])
  );
}

/**
 * Turns the `**` marks of an AI answer into bold runs inside note blocks. Everything else
 * (questions, headings, summaries) is stored as plain text, so there the marks are dropped.
 */
export function readBoldMarks(answer: object): object {
  const { sections, ...rest } = answer as { sections?: unknown };
  return {
    ...(mapStrings(rest, withoutBoldMarks) as object),
    ...(Array.isArray(sections)
      ? {
          sections: sections.map((section: unknown) => {
            if (typeof section !== 'object' || section === null) return section;
            const { blocks, ...fields } = section as { blocks?: unknown };
            return {
              ...(mapStrings(fields, withoutBoldMarks) as object),
              blocks: Array.isArray(blocks) ? blocks.map(readBoldBlock) : blocks,
            };
          }),
        }
      : {}),
  };
}
