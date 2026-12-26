import { normalizeQuestionSegment } from '../questions/index.js';
import {
  MAX_LIST_ITEMS,
  plainText,
  type NoteBlock,
  type RichText,
} from './articles.schema.js';

/**
 * - `same`: the note already says this; it is never added twice.
 * - `conflict`: same thing under the same heading, but a different answer.
 * - `similar`: worded almost the same.
 * An editor decides on the last two.
 */
export type EntryStatus = 'new' | 'same' | 'conflict' | 'similar';
export type EntryDecision = 'skip' | 'add' | 'replace';

export interface ComparedEntry {
  /** "<block index>.<item index>" in the incoming blocks. */
  id: string;
  text: string;
  status: EntryStatus;
  /** The entry of the existing note it was matched with. */
  match: { id: string; text: string } | null;
}

/** A note as it reads on the page: blocks before any heading belong to `title`. */
export interface TitledBlocks {
  title: string;
  blocks: readonly NoteBlock[];
}

/** Tuned on real drafts: rewordings of a fact score above it, neighbouring facts below. */
const SIMILAR_FROM = 0.55;
/** An exact repeat this long means the same thing under any heading; "১৭৮৯" alone does not. */
const LONG_TEXT = 25;

/** Spelling that differs only in spaces, punctuation or digit script counts as equal. */
export function textKey(value: string): string {
  return normalizeQuestionSegment(value).replaceAll(' ', '');
}

interface Entry {
  id: string;
  text: string;
  key: string;
  heading: string;
  /** What the entry is about, when its form says so ("সময়কাল" in "সময়কাল: ১৭৮৯"). */
  label: string | null;
  pairs: Map<string, number>;
  pairCount: number;
}

/** A label without any letter, such as a serial number, says nothing about the row. */
const labelKey = (value: RichText) => {
  const key = textKey(plainText(value));
  return /\p{L}/u.test(key) ? key : null;
};

function itemsOf(block: NoteBlock): Array<{ text: string; label: string | null }> {
  switch (block.type) {
    case 'heading':
      return [];
    case 'facts':
      return block.items.map((i) => ({
        text: `${plainText(i.label)}: ${plainText(i.value)}`,
        label: labelKey(i.label),
      }));
    case 'timeline':
      return block.items.map((i) => ({
        text: [i.when, i.title, i.detail].flatMap((v) => (v ? [plainText(v)] : [])).join(' · '),
        label: labelKey(i.title),
      }));
    case 'table':
      return block.rows.map((row) => ({
        text: row.map(plainText).filter(Boolean).join(' · '),
        label: row[0] ? labelKey(row[0]) : null,
      }));
    case 'bullets':
      return block.items.map((i) => ({ text: plainText(i), label: null }));
    case 'paragraph':
    case 'callout':
    case 'quote':
      return [{ text: plainText(block.text), label: null }];
  }
}

function toPairs(key: string): Map<string, number> {
  const letters = [...key];
  const pairs = new Map<string, number>();
  for (let i = 0; i < letters.length - 1; i++) {
    const pair = `${letters[i]}${letters[i + 1]}`;
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }
  return pairs;
}

/** Share of neighbouring letter pairs two texts have in common, from 0 to 1. */
function similarity(a: Entry, b: Entry): number {
  if (a.pairCount + b.pairCount === 0) return 0;
  let shared = 0;
  for (const [pair, count] of a.pairs) shared += Math.min(count, b.pairs.get(pair) ?? 0);
  return (2 * shared) / (a.pairCount + b.pairCount);
}

function listEntries({ title, blocks }: TitledBlocks): Entry[] {
  const places = placesOf({ title, blocks });
  return blocks.flatMap((block, blockIndex) =>
    itemsOf(block).map(({ text, label }, itemIndex) => {
      const key = textKey(text);
      const pairs = toPairs(key);
      return {
        id: `${blockIndex}.${itemIndex}`,
        text,
        key,
        heading: places[blockIndex]!.heading,
        label,
        pairs,
        pairCount: [...pairs.values()].reduce((sum, n) => sum + n, 0),
      };
    })
  );
}

export function compareNotes(existing: TitledBlocks, incoming: TitledBlocks): ComparedEntry[] {
  const known = listEntries(existing);
  return listEntries(incoming).map((entry) => {
    const found = (status: EntryStatus, match: Entry) => ({
      id: entry.id,
      text: entry.text,
      status,
      match: { id: match.id, text: match.text },
    });

    const exact = known.find(
      (k) => k.key === entry.key && (k.heading === entry.heading || entry.key.length >= LONG_TEXT)
    );
    if (exact) return found('same', exact);

    const sameLabel = known.find(
      (k) => k.label !== null && k.label === entry.label && k.heading === entry.heading
    );
    if (sameLabel) return found('conflict', sameLabel);

    let best: { match: Entry; score: number } | null = null;
    for (const match of known) {
      const score = similarity(entry, match);
      if (score >= SIMILAR_FROM && score > (best?.score ?? 0)) best = { match, score };
    }
    return best
      ? found('similar', best.match)
      : { id: entry.id, text: entry.text, status: 'new' as const, match: null };
  });
}

/** Entries an editor still has to decide on before the notes can be joined. */
export function findUndecided(
  entries: readonly ComparedEntry[],
  decisions: Readonly<Record<string, EntryDecision>>
): ComparedEntry[] {
  return entries.filter(
    (e) => (e.status === 'conflict' || e.status === 'similar') && !decisions[e.id]
  );
}

// Joining -----------------------------------------------------------------------

interface Place {
  heading: string;
  subheading: string;
}

/** The heading and subheading each block stands under. */
function placesOf({ title, blocks }: TitledBlocks): Place[] {
  let place: Place = { heading: textKey(title), subheading: '' };
  return blocks.map((block) => {
    if (block.type === 'heading') {
      const key = textKey(plainText(block.text));
      place =
        block.level === 2
          ? { heading: place.heading, subheading: key }
          : { heading: key, subheading: '' };
    }
    return place;
  });
}

type ListBlock = Extract<NoteBlock, { type: 'facts' | 'bullets' | 'timeline' | 'table' }>;

const isList = (block: NoteBlock): block is ListBlock =>
  block.type === 'facts' ||
  block.type === 'bullets' ||
  block.type === 'timeline' ||
  block.type === 'table';

/** The list as `type` and columns, so rows only ever join a list of the same shape. */
const shapeOf = (block: ListBlock) =>
  block.type === 'table'
    ? `table:${block.columns.map((c) => textKey(plainText(c))).join('|')}`
    : block.type === 'bullets'
      ? `bullets:${Boolean(block.ordered)}`
      : block.type;

const rowsOf = (block: ListBlock): unknown[] => (block.type === 'table' ? block.rows : block.items);

/** The caller guarantees the rows came from a block of the same shape. */
const withRows = (block: ListBlock, rows: unknown[]): ListBlock =>
  ({ ...block, [block.type === 'table' ? 'rows' : 'items']: rows }) as ListBlock;

const headingBlock = (text: RichText, level: 1 | 2): NoteBlock => ({
  type: 'heading',
  level,
  align: null,
  text,
  check_note: null,
});

/** A section on its own page: its title becomes a heading unless it is the topic's name. */
export function startNote(topicName: string, section: TitledBlocks): NoteBlock[] {
  return textKey(section.title) === textKey(topicName)
    ? [...section.blocks]
    : [headingBlock(section.title, 1), ...section.blocks];
}

/** Puts one block where it belongs: into a matching list, or under its heading. */
function insertBlock(
  note: { title: string; blocks: NoteBlock[] },
  block: NoteBlock,
  heading: RichText,
  subheading: RichText | null
): void {
  const { blocks } = note;
  const headingKey = textKey(plainText(heading));
  const subKey = subheading ? textKey(plainText(subheading)) : '';
  const places = placesOf(note);
  const inHeading = (i: number) => places[i]!.heading === headingKey;

  if (isList(block)) {
    const titleKey = (b: ListBlock, sub: string) => (b.title ? textKey(b.title) : sub);
    const index = blocks.findIndex(
      (b, i) =>
        isList(b) &&
        inHeading(i) &&
        shapeOf(b) === shapeOf(block) &&
        titleKey(b, places[i]!.subheading) === titleKey(block, subKey) &&
        rowsOf(b).length + rowsOf(block).length <= MAX_LIST_ITEMS
    );
    const target = blocks[index];
    if (target && isList(target)) {
      blocks[index] = withRows(target, [...rowsOf(target), ...rowsOf(block)]);
      return;
    }
  }

  const lastWhere = (test: (index: number) => boolean) =>
    blocks.reduce((last, _block, i) => (test(i) ? i : last), -1);
  const sameSub = lastWhere((i) => inHeading(i) && places[i]!.subheading === subKey);
  if (sameSub >= 0) {
    blocks.splice(sameSub + 1, 0, block);
    return;
  }

  const added = subheading ? [headingBlock(subheading, 2), block] : [block];
  const headingEnd = lastWhere(inHeading);
  if (headingEnd >= 0) {
    // Without a subheading it goes first, or it would read as part of the last one.
    blocks.splice(subheading ? headingEnd + 1 : blocks.findIndex((_b, i) => inHeading(i)), 0, ...added);
  } else if (headingKey === textKey(note.title)) {
    blocks.unshift(...added);
  } else {
    blocks.push(headingBlock(heading, 1), ...added);
  }
}

function keepItems(block: NoteBlock, keep: (itemIndex: number) => boolean): NoteBlock | null {
  if (!isList(block)) return keep(0) ? block : null;
  const rows = rowsOf(block).filter((_row, i) => keep(i));
  return rows.length > 0 ? withRows(block, rows) : null;
}

/** Adds what is new in a section to the note, following the editor's decisions. */
export function mergeNotes(
  existing: TitledBlocks,
  section: TitledBlocks,
  decisions: Readonly<Record<string, EntryDecision>>
): NoteBlock[] {
  const note = { title: existing.title, blocks: [...existing.blocks] };
  const adds = new Set<string>();
  const outdated = new Set<string>();

  for (const entry of compareNotes(existing, section)) {
    const decision = entry.status === 'new' ? 'add' : entry.status === 'same' ? 'skip' : decisions[entry.id];
    if (decision === 'add') adds.add(entry.id);
    if (decision !== 'replace' || !entry.match) continue;

    const [from, fromItem] = splitId(entry.id);
    const [to, toItem] = splitId(entry.match.id);
    const source = section.blocks[from]!;
    const target = note.blocks[to]!;
    const fits = isList(source) && isList(target) && shapeOf(source) === shapeOf(target);
    if (fits && !outdated.has(entry.match.id)) {
      const rows = [...rowsOf(target)];
      rows[toItem] = rowsOf(source)[fromItem];
      note.blocks[to] = withRows(target, rows);
      // A second replacement of the same line must not undo the first.
      outdated.add(entry.match.id);
    } else {
      adds.add(entry.id);
      if (!fits) outdated.add(`drop:${entry.match.id}`);
    }
  }

  note.blocks = note.blocks.flatMap(
    (block, b) => keepItems(block, (i) => !outdated.has(`drop:${b}.${i}`)) ?? []
  );

  let heading: RichText = section.title;
  let subheading: RichText | null = null;
  section.blocks.forEach((block, b) => {
    if (block.type === 'heading') {
      if (block.level === 2) subheading = block.text;
      else [heading, subheading] = [block.text, null];
      return;
    }
    const kept = keepItems(block, (i) => adds.has(`${b}.${i}`));
    if (kept) insertBlock(note, kept, heading, subheading);
  });
  return note.blocks;
}

function splitId(id: string): [number, number] {
  const [block = 0, item = 0] = id.split('.').map(Number);
  return [block, item];
}
