import type {
  ComparedEntry,
  EntryDecision,
  ExistingNoteChoice,
  NoteComparison,
} from '../types/notesAdmin.types';

export type MergeMode = ExistingNoteChoice['mode'];

/** Kept by the entry's text, so editing another part of the note does not lose a decision. */
export type Decisions = Readonly<Record<string, EntryDecision>>;

export const needsDecision = (entry: ComparedEntry) =>
  entry.status === 'conflict' || entry.status === 'similar';

export function countMerge(entries: readonly ComparedEntry[], decisions: Decisions) {
  const open = entries.filter(needsDecision);
  return {
    known: entries.filter((e) => e.status === 'same').length,
    fresh: entries.filter((e) => e.status === 'new').length,
    undecided: open.filter((e) => !decisions[e.text]).length,
    chosen: open.filter((e) => (decisions[e.text] ?? 'skip') !== 'skip').length,
  };
}

/** Why the section cannot go into the topic's note yet, or null when it can. */
export function findMergeBlocker(
  { existing, entries }: NoteComparison,
  mode: MergeMode,
  decisions: Decisions
): string | null {
  if (!existing || mode === 'replace') return null;
  const { undecided, fresh, chosen } = countMerge(entries, decisions);
  if (undecided > 0) return 'প্রায় একই তথ্যগুলোর কোনটি থাকবে ঠিক করুন';
  return fresh + chosen === 0 ? 'নতুন কোনো তথ্য নেই, "বাদ দিন" চাপুন' : null;
}

export function buildNoteChoice(
  { existing, entries }: NoteComparison,
  mode: MergeMode,
  decisions: Decisions
): ExistingNoteChoice | null {
  if (!existing) return null;
  const base_updated_at = existing.updated_at;
  if (mode === 'replace') return { mode, base_updated_at };
  return {
    mode,
    base_updated_at,
    decisions: Object.fromEntries(
      entries.filter(needsDecision).map((entry) => [entry.id, decisions[entry.text] ?? 'skip'])
    ),
  };
}
