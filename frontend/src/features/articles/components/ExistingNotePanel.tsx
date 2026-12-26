'use client';

import Link from 'next/link';
import { toBanglaNumber } from '@/lib/banglaNumber';
import type { ComparedEntry, EntryDecision, StoredNote } from '../types/notesAdmin.types';
import { countMerge, needsDecision, type Decisions, type MergeMode } from '../utils/noteMerge';
import { NoteBlocks } from './NoteBlocks';

const DECISIONS: ReadonlyArray<{ value: EntryDecision; label: string }> = [
  { value: 'skip', label: 'আগেরটি রাখুন' },
  { value: 'replace', label: 'নতুনটি বসান' },
  { value: 'add', label: 'দুটোই রাখুন' },
];

const SUMMARY =
  'flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[var(--color-primary-hover)]';

function EntryList({ title, entries }: { title: string; entries: readonly ComparedEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <details>
      <summary className={SUMMARY}>
        {title} ({toBanglaNumber(entries.length)}টি)
      </summary>
      <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text-primary)]">
        {entries.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ul>
    </details>
  );
}

function EntryChoice({
  entry,
  decision,
  onDecide,
}: {
  entry: ComparedEntry;
  decision: EntryDecision | undefined;
  onDecide: (decision: EntryDecision) => void;
}) {
  return (
    <li className="space-y-2 rounded-lg bg-[var(--color-warning-bg)] p-3">
      <p className="text-sm font-semibold text-[var(--color-warning)]">
        {entry.status === 'conflict' ? 'একই বিষয়, কিন্তু তথ্য আলাদা' : 'প্রায় একই তথ্য'}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-[var(--text-primary)]">
        <dt className="text-[var(--text-secondary)]">আগে আছে</dt>
        <dd>{entry.match?.text}</dd>
        <dt className="text-[var(--text-secondary)]">এই পাতায়</dt>
        <dd>{entry.text}</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        {DECISIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={decision === value}
            onClick={() => onDecide(value)}
            className="min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary)] aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}

interface ExistingNotePanelProps {
  /** Unique on the page, to keep the radio buttons of several panels apart. */
  id: string;
  existing: StoredNote;
  entries: readonly ComparedEntry[];
  mode: MergeMode;
  onMode: (mode: MergeMode) => void;
  decisions: Decisions;
  onDecide: (text: string, decision: EntryDecision) => void;
}

/** Shown when a topic already has a note: what is new, what is known, and what to keep. */
export function ExistingNotePanel({
  id,
  existing,
  entries,
  mode,
  onMode,
  decisions,
  onDecide,
}: ExistingNotePanelProps) {
  const count = countMerge(entries, decisions);
  const modes = [
    {
      value: 'merge',
      label: 'শুধু নতুন তথ্য আগের নোটে যোগ করুন',
      hint: `নতুন ${toBanglaNumber(count.fresh)}টি · আগে থেকেই আছে ${toBanglaNumber(count.known)}টি`,
    },
    {
      value: 'replace',
      label: 'আগের নোট মুছে এটি বসান',
      hint: 'আগের নোটের কোনো লেখা আর থাকবে না',
    },
  ] as const;

  return (
    <section
      aria-label="এই টপিকের আগের নোট"
      className="space-y-3 rounded-xl border border-[var(--color-primary-border)] p-3 sm:p-4"
    >
      <div>
        <h4 className="text-base font-semibold text-[var(--text-primary)]">
          এই টপিকে আগে থেকেই নোট আছে
        </h4>
        {existing.status === 'draft' ? (
          <p className="text-sm text-[var(--color-warning)]">
            সেটি এখনো খসড়া। এখানে যোগ করলে পুরো নোটটিই প্রকাশ হবে।
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-2">
        <legend className="sr-only">আগের নোটের কী হবে</legend>
        {modes.map(({ value, label, hint }) => (
          <label
            key={value}
            className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-default)] px-3 py-2 has-checked:border-[var(--color-primary)] has-checked:bg-[var(--color-primary-soft)]"
          >
            <input
              type="radio"
              name={`${id}-mode`}
              checked={mode === value}
              onChange={() => onMode(value)}
              className="mt-1.5 h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>
              <span className="block text-sm font-semibold text-[var(--text-primary)]">{label}</span>
              <span className="block text-sm text-[var(--text-secondary)]">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {mode === 'merge' ? (
        <>
          {entries.some(needsDecision) ? (
            <ul className="space-y-2">
              {entries.filter(needsDecision).map((entry) => (
                <EntryChoice
                  key={entry.id}
                  entry={entry}
                  decision={decisions[entry.text]}
                  onDecide={(decision) => onDecide(entry.text, decision)}
                />
              ))}
            </ul>
          ) : null}
          <EntryList
            title="নতুন, যোগ হবে"
            entries={entries.filter((entry) => entry.status === 'new')}
          />
          <EntryList
            title="আগে থেকেই আছে, যোগ হবে না"
            entries={entries.filter((entry) => entry.status === 'same')}
          />
        </>
      ) : null}

      <details>
        <summary className={SUMMARY}>আগের নোটটি দেখুন</summary>
        <div className="rounded-lg border border-[var(--border-default)] p-3">
          <NoteBlocks blocks={existing.blocks} />
        </div>
        <Link
          href={`/admin/notes/${existing.topic_id}`}
          target="_blank"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--color-primary-hover)] underline"
        >
          আগের নোটটি নতুন ট্যাবে খুলে বদলান
        </Link>
      </details>
    </section>
  );
}
