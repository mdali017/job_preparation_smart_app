import type { JSONContent } from '@tiptap/core';
import {
  TEXT_MARKS,
  type CalloutTone,
  type NoteBlock,
  type RichText,
  type TextRun,
} from '../types/articles.types';

/**
 * The editor works on one continuous page; notes are stored as typed blocks, which the
 * learner screens need. These two functions translate between them.
 *
 * Fact lists and timelines are tables in the editor, marked with `kind`, so a writer fills
 * cells instead of learning a notation.
 */
export type TableKind = 'table' | 'facts' | 'timeline';

/** Editor heading levels, so that the page keeps its own h1 and h2. */
export const HEADING_LEVEL = { 1: 3, 2: 4 } as const;

// Blocks → editor ---------------------------------------------------------------

function textNodes(value: RichText): JSONContent[] {
  const runs: TextRun[] = typeof value === 'string' ? [{ text: value, marks: [] }] : value;
  return runs.flatMap(({ text, marks }) =>
    text.split('\n').flatMap((line, index) => [
      ...(index > 0 ? [{ type: 'hardBreak' }] : []),
      ...(line
        ? [{ type: 'text', text: line, ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}) }]
        : []),
    ])
  );
}

const paragraph = (value: RichText, attrs?: JSONContent['attrs']): JSONContent => ({
  type: 'paragraph',
  ...(attrs ? { attrs } : {}),
  content: textNodes(value),
});

const heading = (value: RichText, level: 1 | 2, attrs: JSONContent['attrs'] = {}): JSONContent => ({
  type: 'heading',
  attrs: { ...attrs, level: HEADING_LEVEL[level] },
  content: textNodes(value),
});

function table(kind: TableKind, rows: RichText[][], checkNote: string | null, header?: RichText[]) {
  const row = (cells: RichText[], type: 'tableCell' | 'tableHeader'): JSONContent => ({
    type: 'tableRow',
    content: cells.map((cell) => ({ type, content: [paragraph(cell)] })),
  });
  return {
    type: 'table',
    attrs: { kind, checkNote },
    content: [...(header ? [row(header, 'tableHeader')] : []), ...rows.map((r) => row(r, 'tableCell'))],
  };
}

function blockNodes(block: NoteBlock): JSONContent[] {
  const checkNote = block.check_note;
  const title = 'title' in block && block.title ? [heading(block.title, 2)] : [];
  switch (block.type) {
    case 'heading':
      return [heading(block.text, block.level ?? 1, { checkNote, textAlign: block.align ?? null })];
    case 'paragraph':
      return [paragraph(block.text, { checkNote, textAlign: block.align ?? null })];
    case 'bullets':
      return [
        ...title,
        {
          type: block.ordered ? 'orderedList' : 'bulletList',
          attrs: { checkNote },
          content: block.items.map((item) => ({ type: 'listItem', content: [paragraph(item)] })),
        },
      ];
    case 'facts':
      return [...title, table('facts', block.items.map((i) => [i.label, i.value]), checkNote)];
    case 'timeline':
      return [
        ...title,
        table('timeline', block.items.map((i) => [i.when, i.title, i.detail ?? '']), checkNote),
      ];
    case 'table': {
      const rows = block.rows.map((row) => block.columns.map((_column, i) => row[i] ?? ''));
      const hasHeader = block.columns.some((column) => column.length > 0);
      return [...title, table('table', rows, checkNote, hasHeader ? block.columns : undefined)];
    }
    case 'callout':
      return [
        { type: 'callout', attrs: { checkNote, tone: block.tone }, content: [paragraph(block.text)] },
      ];
    case 'quote':
      return [
        {
          type: 'blockquote',
          attrs: { checkNote },
          content: [paragraph(block.text), ...(block.by ? [paragraph(`— ${block.by}`)] : [])],
        },
      ];
  }
}

export function blocksToDoc(blocks: readonly NoteBlock[]): JSONContent {
  const content = blocks.flatMap(blockNodes);
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph' }] };
}

// Editor → blocks ---------------------------------------------------------------

/** NFC gives every Bangla letter one spelling; joiners (as in র‍্যাব) are kept. */
const clean = (text: string) => text.normalize('NFC').replaceAll('\u00a0', ' ');

function toRichText(nodes: readonly JSONContent[] = []): RichText {
  const runs: TextRun[] = [];
  for (const node of nodes) {
    const text = node.type === 'hardBreak' ? '\n' : clean(node.text ?? '');
    const types = (node.marks ?? []).map((mark) => mark.type);
    const marks = TEXT_MARKS.filter((mark) => types.includes(mark));
    const last = runs.at(-1);
    if (last && last.marks.join() === marks.join()) last.text += text;
    else if (text) runs.push({ text, marks });
  }
  return trim(runs);
}

function trim(runs: TextRun[]): RichText {
  const kept = runs.map((run) => ({ ...run }));
  while (kept[0] && !(kept[0].text = kept[0].text.trimStart())) kept.shift();
  for (let last = kept.at(-1); last && !(last.text = last.text.trimEnd()); last = kept.at(-1)) {
    kept.pop();
  }
  return kept.every((run) => run.marks.length === 0) ? kept.map((run) => run.text).join('') : kept;
}

/** Several paragraphs in one cell or box become lines of one text. */
const linesOf = (node: JSONContent): RichText =>
  toRichText(
    (node.content ?? []).flatMap((child, index) => [
      ...(index > 0 ? [{ type: 'hardBreak' }] : []),
      ...(child.content ?? []),
    ])
  );

export const plainText = (value: RichText) =>
  typeof value === 'string' ? value : value.map((run) => run.text).join('');

/** Rows of equal width. A merged cell keeps its text in its first place, the rest is blank. */
function tableGrid(node: JSONContent): RichText[][] {
  const grid: RichText[][] = [];
  (node.content ?? []).forEach((row, y) => {
    let x = 0;
    for (const cell of row.content ?? []) {
      while (grid[y]?.[x] !== undefined) x++;
      const { colspan = 1, rowspan = 1 } = (cell.attrs ?? {}) as { colspan?: number; rowspan?: number };
      for (let dy = 0; dy < rowspan; dy++) {
        for (let dx = 0; dx < colspan; dx++) {
          (grid[y + dy] ??= [])[x + dx] = dy === 0 && dx === 0 ? linesOf(cell) : '';
        }
      }
      x += colspan;
    }
  });
  const width = Math.max(0, ...grid.map((row) => row.length));
  return grid.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ''));
}

function tableBlock(node: JSONContent, check_note: string | null): NoteBlock[] {
  const hasHeader =
    node.content?.[0]?.content?.every((cell) => cell.type === 'tableHeader') ?? false;
  const grid = tableGrid(node);
  const header = hasHeader ? grid[0]! : null;
  const rows = grid.slice(header ? 1 : 0).filter((row) => row.some((cell) => cell.length > 0));
  if (rows.length === 0 && !header?.some((cell) => cell.length > 0)) return [];

  const filled = (cells: number) =>
    !header && rows.every((row) => row.slice(0, cells).every((cell) => cell.length > 0));
  const width = grid[0]!.length;
  const base = { title: null, check_note };
  if (width === 1) {
    return [{ ...base, type: 'bullets', ordered: false, items: [...(header ? [header] : []), ...rows].flat() }];
  }
  if (node.attrs?.kind === 'facts' && width === 2 && filled(2)) {
    const items = rows.map(([label = '', value = '']) => ({ label, value }));
    return [{ ...base, type: 'facts', items }];
  }
  if (node.attrs?.kind === 'timeline' && width === 3 && filled(2)) {
    const items = rows.map(([when = '', title = '', detail = '']) => ({
      when,
      title,
      detail: detail.length > 0 ? detail : null,
    }));
    return [{ ...base, type: 'timeline', items }];
  }
  const columns = header ?? Array<RichText>(width).fill('');
  // A heading row on its own is still what the writer typed, so it is kept as a row.
  return rows.length > 0
    ? [{ ...base, type: 'table', columns, rows }]
    : [{ ...base, type: 'table', columns: columns.map(() => ''), rows: [columns] }];
}

function nodeBlocks(node: JSONContent): NoteBlock[] {
  const check_note = (node.attrs?.checkNote as string | null | undefined) ?? null;
  const align = node.attrs?.textAlign === 'center' ? ('center' as const) : null;

  switch (node.type) {
    case 'heading': {
      const text = toRichText(node.content);
      const level = node.attrs?.level === HEADING_LEVEL[2] ? 2 : 1;
      return text.length > 0 ? [{ type: 'heading', level, align, text, check_note }] : [];
    }
    case 'paragraph': {
      const text = toRichText(node.content);
      return text.length > 0 ? [{ type: 'paragraph', align, text, check_note }] : [];
    }
    case 'bulletList':
    case 'orderedList': {
      const items = (node.content ?? []).map(linesOf).filter((item) => item.length > 0);
      const ordered = node.type === 'orderedList';
      return items.length > 0 ? [{ type: 'bullets', title: null, ordered, items, check_note }] : [];
    }
    case 'callout': {
      const text = linesOf(node);
      const tone = (node.attrs?.tone as CalloutTone | undefined) ?? 'note';
      return text.length > 0 ? [{ type: 'callout', tone, text, check_note }] : [];
    }
    case 'blockquote': {
      const lines = node.content ?? [];
      // "— নাম" on the last line names the speaker.
      const by =
        lines.length > 1
          ? /^[—–-]\s*(.+)$/s.exec(plainText(toRichText(lines.at(-1)?.content)))?.[1]
          : undefined;
      const text = linesOf({ content: by ? lines.slice(0, -1) : lines });
      return text.length > 0 ? [{ type: 'quote', text, by: by ?? null, check_note }] : [];
    }
    case 'table':
      return tableBlock(node, check_note);
    default:
      return [];
  }
}

export function docToBlocks(doc: JSONContent): NoteBlock[] {
  return (doc.content ?? []).flatMap(nodeBlocks);
}
