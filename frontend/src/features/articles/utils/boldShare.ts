import type { NoteBlock, RichText } from '../types/articles.types';

/** Above this share bold no longer points at anything. */
export const MAX_BOLD_SHARE = 0.2;

function textsOf(block: NoteBlock): RichText[] {
  switch (block.type) {
    case 'facts':
      return block.items.flatMap((item) => [item.label, item.value]);
    case 'timeline':
      return block.items.flatMap((item) => [item.when, item.title, item.detail ?? '']);
    case 'bullets':
      return block.items;
    case 'table':
      return [...block.columns, ...block.rows.flat()];
    // A heading is bold by nature and does not count.
    case 'heading':
      return [];
    default:
      return [block.text];
  }
}

/** Part of the note's letters that is bold, from 0 to 1. */
export function boldShare(blocks: readonly NoteBlock[]): number {
  let all = 0;
  let bold = 0;
  for (const text of blocks.flatMap(textsOf)) {
    const runs = typeof text === 'string' ? [{ text, marks: [] as string[] }] : text;
    for (const run of runs) {
      const length = run.text.replace(/\s/g, '').length;
      all += length;
      if ((run.marks as string[]).includes('bold')) bold += length;
    }
  }
  return all === 0 ? 0 : bold / all;
}
