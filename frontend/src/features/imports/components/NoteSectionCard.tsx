'use client';

import { useState } from 'react';
import Link from 'next/link';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, CARD, ErrorNote, FIELD, LABEL, TEXT_AREA } from '@/components/ui/formControls';
import { useCompareNoteQuery } from '@/features/articles/api/notesAdminApi';
import { ExistingNotePanel } from '@/features/articles/components/ExistingNotePanel';
import { Importance, ImportanceSelect } from '@/features/articles/components/Importance';
import { NoteWriter } from '@/features/articles/components/NoteWriter';
import type { CompareNoteArgs } from '@/features/articles/types/notesAdmin.types';
import {
  buildNoteChoice,
  findMergeBlocker,
  type Decisions,
  type MergeMode,
} from '@/features/articles/utils/noteMerge';
import { TopicPicker } from '@/features/taxonomy/components/TopicPicker';
import { errorText } from '@/lib/backendQuery';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useRejectSectionMutation, useReviewSectionMutation } from '../api/importsApi';
import type { NoteSection, ReviewSectionPayload } from '../types/imports.types';

interface NoteSectionCardProps {
  importId: string;
  subjectId: string | null;
  section: NoteSection;
}

export function NoteSectionCard(props: NoteSectionCardProps) {
  const { section } = props;
  if (section.status === 'draft') return <DraftSectionCard {...props} />;

  const approved = section.status === 'approved';
  return (
    <section className={`${CARD} flex items-center justify-between gap-3`}>
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{section.title_bn}</h3>
      <span className="flex shrink-0 items-center gap-3">
        {approved && section.topic_id ? (
          <Link
            href={`/admin/notes/${section.topic_id}`}
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--color-primary-hover)] underline"
          >
            নোটটি খুলুন
          </Link>
        ) : null}
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            approved
              ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
          }`}
        >
          {approved ? 'প্রকাশিত' : 'বাদ দেওয়া'}
        </span>
      </span>
    </section>
  );
}

/** Compares the section with the topic's note, a moment after the editor stops typing. */
function useNoteComparison(args: CompareNoteArgs | null) {
  const key = args ? JSON.stringify(args) : null;
  const settledKey = useDebouncedValue(key, 600);
  const { data, currentData, error } = useCompareNoteQuery(
    settledKey ? (JSON.parse(settledKey) as CompareNoteArgs) : skipToken
  );
  return {
    /** Only a result for exactly what is on screen may be acted on. */
    ready: key === settledKey ? currentData : undefined,
    /** The last result stays visible while typing, so the panel does not jump. */
    shown: data?.existing?.topic_id === args?.topicId ? data : undefined,
    error: key === settledKey && !currentData ? error : undefined,
  };
}

function DraftSectionCard({ importId, subjectId, section }: NoteSectionCardProps) {
  // Only changed fields are kept here, so untouched ones follow the server.
  const [edits, setEdits] = useState<Partial<ReviewSectionPayload>>({});
  const [mode, setMode] = useState<MergeMode>('merge');
  const [decisions, setDecisions] = useState<Decisions>({});
  const [error, setError] = useState<string | null>(null);
  const [review, { isLoading: saving, originalArgs }] = useReviewSectionMutation();
  const [reject, { isLoading: rejecting }] = useRejectSectionMutation();

  const stored: ReviewSectionPayload = {
    title_bn: section.title_bn,
    summary: section.summary,
    importance: section.importance,
    topic_id: section.topic_id,
    blocks: section.blocks,
  };
  const value = { ...stored, ...edits };
  const changed = JSON.stringify(value) !== JSON.stringify(stored);
  const change = (patch: Partial<ReviewSectionPayload>) => setEdits((prev) => ({ ...prev, ...patch }));

  const comparison = useNoteComparison(
    value.topic_id && value.blocks.length > 0
      ? { topicId: value.topic_id, title: value.title_bn, blocks: value.blocks }
      : null
  );
  const existing = comparison.shown?.existing ?? null;

  const blocker = !value.topic_id
    ? 'টপিক নির্বাচন করুন'
    : value.blocks.length === 0
      ? 'নোটটি খালি'
      : value.blocks.some((block) => block.check_note)
        ? 'হলুদ চিহ্নিত তথ্য মিলিয়ে দেখুন'
        : comparison.error
          ? errorText(comparison.error)
          : !comparison.ready
            ? 'আগের নোটের সাথে মেলানো হচ্ছে…'
            : findMergeBlocker(comparison.ready, mode, decisions);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const save = () =>
    run(() => review({ importId, sectionId: section.id, action: 'save', input: value }).unwrap());
  const approve = () =>
    run(async () => {
      if (!comparison.ready) return;
      const existing_note = buildNoteChoice(comparison.ready, mode, decisions);
      await review({
        importId,
        sectionId: section.id,
        action: 'approve',
        input: { ...value, existing_note },
      }).unwrap();
    });

  return (
    <section className={`${CARD} space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold leading-[1.4] text-[var(--text-primary)]">
          {value.title_bn}
          {section.title_en ? (
            <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
              {section.title_en}
            </span>
          ) : null}
        </h3>
        <Importance value={value.importance} />
      </div>

      <details>
        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-[var(--color-primary-hover)]">
          শিরোনাম, সারকথা ও গুরুত্ব বদলান
        </summary>
        <div className="mt-2 space-y-3">
          <label className="block">
            <span className={LABEL}>শিরোনাম</span>
            <input
              value={value.title_bn}
              onChange={(event) => change({ title_bn: event.target.value })}
              className={FIELD}
            />
          </label>
          <label className="block">
            <span className={LABEL}>এক কথায় সার</span>
            <textarea
              value={value.summary}
              rows={2}
              onChange={(event) => change({ summary: event.target.value })}
              className={TEXT_AREA}
            />
          </label>
          <ImportanceSelect
            value={value.importance}
            onChange={(importance) => change({ importance })}
          />
        </div>
      </details>

      {value.summary ? (
        <p className="text-base text-[var(--text-secondary)]">{value.summary}</p>
      ) : null}

      <NoteWriter blocks={value.blocks} onChange={(blocks) => change({ blocks })} />

      <TopicPicker
        topicId={value.topic_id}
        subjectId={subjectId}
        suggestedName={value.title_bn}
        onChange={({ topic_id }) => change({ topic_id })}
      />

      {existing ? (
        <ExistingNotePanel
          id={section.id}
          existing={existing}
          entries={comparison.shown?.entries ?? []}
          mode={mode}
          onMode={setMode}
          decisions={decisions}
          onDecide={(text, decision) => setDecisions((prev) => ({ ...prev, [text]: decision }))}
        />
      ) : null}

      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          look="primary"
          busy={saving && originalArgs?.action === 'approve'}
          disabled={blocker !== null || saving}
          onClick={approve}
        >
          {!existing ? 'নোট প্রকাশ করুন' : mode === 'merge' ? 'আগের নোটে যোগ করুন' : 'নোট বদলে দিন'}
        </Button>
        <Button
          busy={saving && originalArgs?.action === 'save'}
          disabled={saving || !changed}
          onClick={save}
        >
          খসড়া সংরক্ষণ
        </Button>
        <Button
          look="danger"
          busy={rejecting}
          onClick={() => run(() => reject({ importId, sectionId: section.id }).unwrap())}
        >
          বাদ দিন
        </Button>
        {blocker ? (
          <p className="text-sm text-[var(--color-warning)]">প্রকাশের আগে: {blocker}</p>
        ) : null}
      </div>
    </section>
  );
}
