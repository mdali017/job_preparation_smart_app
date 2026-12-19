'use client';

import { useState } from 'react';
import { Check, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import { Importance } from '@/features/articles/components/Importance';
import { NoteBlockView } from '@/features/articles/components/NoteBlocks';
import type { NoteBlock, NoteBlockType } from '@/features/articles/types/articles.types';
import { errorText } from '@/lib/backendQuery';
import { useRejectSectionMutation, useReviewSectionMutation } from '../api/importsApi';
import type { NoteSection, ReviewSectionPayload } from '../types/imports.types';
import { BLOCK_META, blockToText, createBlock, textToBlock } from '../utils/noteText';
import { TopicPicker } from './TopicPicker';
import { Button, CARD, ErrorNote, FIELD, LABEL, TEXT_AREA } from './ui';

interface BlockEditorProps {
  block: NoteBlock;
  onChange: (block: NoteBlock) => void;
  onDelete: () => void;
}

function BlockEditor({ block, onChange, onDelete }: BlockEditorProps) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meta = BLOCK_META[block.type];

  function handleDone() {
    const result = textToBlock(block, text ?? '');
    if ('error' in result) {
      setError(result.error);
      return;
    }
    onChange(result.block);
    setText(null);
    setError(null);
  }

  return (
    <div className="space-y-2">
      {block.check_note ? (
        <div className="flex flex-wrap items-start gap-2 rounded-lg bg-[var(--color-warning-bg)] px-3 py-2.5 text-sm text-[var(--color-warning)]">
          <TriangleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 basis-48">
            <span className="font-semibold">যাচাই করুন: </span>
            {block.check_note}
          </p>
          <Button onClick={() => onChange({ ...block, check_note: null })}>
            <Check aria-hidden="true" className="h-4 w-4" />
            মিলিয়ে দেখেছি
          </Button>
        </div>
      ) : null}

      {text === null ? (
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <NoteBlockView block={block} />
          </div>
          <div className="flex shrink-0 flex-col">
            <button
              type="button"
              aria-label={`${meta.label} সম্পাদনা`}
              onClick={() => setText(blockToText(block))}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={`${meta.label} মুছুন`}
              onClick={onDelete}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-error)] hover:bg-[var(--color-error-bg)]"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border border-[var(--color-primary-border)] p-3">
          {'title' in block ? (
            <label className="block">
              <span className={LABEL}>অংশের শিরোনাম (ঐচ্ছিক)</span>
              <input
                value={block.title ?? ''}
                onChange={(event) => onChange({ ...block, title: event.target.value || null })}
                className={FIELD}
              />
            </label>
          ) : null}
          <label className="block">
            <span className={LABEL}>
              {meta.label} · {meta.hint}
            </span>
            <textarea
              value={text}
              rows={Math.min(12, text.split('\n').length + 1)}
              onChange={(event) => setText(event.target.value)}
              className={TEXT_AREA}
            />
          </label>
          <ErrorNote>{error}</ErrorNote>
          <Button look="primary" onClick={handleDone}>
            ঠিক আছে
          </Button>
        </div>
      )}
    </div>
  );
}

interface NoteSectionCardProps {
  importId: string;
  subjectId: string | null;
  section: NoteSection;
}

export function NoteSectionCard({ importId, subjectId, section }: NoteSectionCardProps) {
  // Only changed fields are kept here, so untouched ones follow the server.
  const [edits, setEdits] = useState<Partial<ReviewSectionPayload>>({});
  // Blocks have no id of their own; this makes open editors follow their block on delete.
  const [blockKeys, setBlockKeys] = useState(() => section.blocks.map((_, index) => index));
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
  const doubts = value.blocks.filter((block) => block.check_note).length;
  const blocker = !value.topic_id
    ? 'টপিক নির্বাচন করুন'
    : doubts > 0
      ? 'হলুদ চিহ্নিত তথ্য মিলিয়ে দেখুন'
      : value.blocks.length === 0
        ? 'নোটটি খালি'
        : null;

  if (section.status !== 'draft') {
    return (
      <section className={`${CARD} flex items-center justify-between gap-3`}>
        <h3 className="text-base font-semibold text-[var(--text-primary)]">{section.title_bn}</h3>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
            section.status === 'approved'
              ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
          }`}
        >
          {section.status === 'approved' ? 'প্রকাশিত' : 'বাদ দেওয়া'}
        </span>
      </section>
    );
  }

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const submit = (action: 'save' | 'approve') =>
    run(() => review({ importId, sectionId: section.id, action, input: value }).unwrap());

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
          <label className="block">
            <span className={LABEL}>গুরুত্ব</span>
            <select
              value={value.importance}
              onChange={(event) => change({ importance: Number(event.target.value) })}
              className={FIELD}
            >
              <option value={0}>সাধারণ</option>
              <option value={1}>★</option>
              <option value={2}>★★</option>
              <option value={3}>★★★</option>
            </select>
          </label>
        </div>
      </details>

      {value.summary ? (
        <p className="text-base text-[var(--text-secondary)]">{value.summary}</p>
      ) : null}

      <div className="space-y-4">
        {value.blocks.map((block, index) => (
          <BlockEditor
            key={blockKeys[index] ?? index}
            block={block}
            onChange={(next) =>
              change({ blocks: value.blocks.map((b, i) => (i === index ? next : b)) })
            }
            onDelete={() => {
              setBlockKeys((keys) => keys.filter((_, i) => i !== index));
              change({ blocks: value.blocks.filter((_, i) => i !== index) });
            }}
          />
        ))}
      </div>

      <label className="block">
        <span className="sr-only">নতুন অংশ যোগ করুন</span>
        <select
          value=""
          onChange={(event) => {
            setBlockKeys((keys) => [...keys, Math.max(-1, ...keys) + 1]);
            change({ blocks: [...value.blocks, createBlock(event.target.value as NoteBlockType)] });
          }}
          className={FIELD}
        >
          <option value="">+ নতুন অংশ যোগ করুন</option>
          {Object.entries(BLOCK_META).map(([type, meta]) => (
            <option key={type} value={type}>
              {meta.label}
            </option>
          ))}
        </select>
      </label>

      <TopicPicker
        topicId={value.topic_id}
        subjectId={subjectId}
        suggestedName={value.title_bn}
        onChange={({ topic_id }) => change({ topic_id })}
      />

      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          look="primary"
          busy={saving && originalArgs?.action === 'approve'}
          disabled={blocker !== null || saving}
          onClick={() => submit('approve')}
        >
          নোট প্রকাশ করুন
        </Button>
        <Button
          busy={saving && originalArgs?.action === 'save'}
          disabled={saving || !changed}
          onClick={() => submit('save')}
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
