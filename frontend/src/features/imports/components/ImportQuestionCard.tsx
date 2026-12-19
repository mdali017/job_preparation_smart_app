'use client';

import { useState } from 'react';
import Link from 'next/link';
import { GitMerge, Pencil } from 'lucide-react';
import { StatusBadge } from '@/features/questions/components/StatusBadge';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useDecideDuplicateMutation, useReviewQuestionMutation } from '../api/importsApi';
import type { ImportQuestion, ReviewQuestionPayload } from '../types/imports.types';
import { findPublishBlocker } from '../utils/reviewRules';
import { TopicPicker } from './TopicPicker';
import { Button, CARD, ErrorNote, FIELD, LABEL, TEXT_AREA } from './ui';

const OPTION_KEYS = [
  ['a', 'ক'],
  ['b', 'খ'],
  ['c', 'গ'],
  ['d', 'ঘ'],
] as const;
/** Below this the AI itself was unsure of what it read. */
const LOW_CONFIDENCE = 0.8;

function ExamTags({ exams }: { exams: string[] }) {
  if (exams.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="যে পরীক্ষায় এসেছে">
      {exams.map((exam) => (
        <li
          key={exam}
          className="rounded-full bg-[var(--color-info-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-info)]"
        >
          {exam}
        </li>
      ))}
    </ul>
  );
}

function PlainQuestion({ title, question }: { title: string; question: ImportQuestion }) {
  return (
    <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
      <p className="text-xs font-semibold text-[var(--text-secondary)]">{title}</p>
      <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">
        {question.question_text}
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {OPTION_KEYS.map(([key, label], index) => (
          <li
            key={key}
            className={
              question.correct_option === key
                ? 'font-semibold text-[var(--color-success)]'
                : 'text-[var(--text-secondary)]'
            }
          >
            {label}. {question.options[index]}
            {question.correct_option === key ? ' ✓' : ''}
          </li>
        ))}
      </ul>
      {question.correct_option ? null : (
        <p className="mt-1 text-xs text-[var(--text-muted)]">উত্তর দেওয়া নেই</p>
      )}
    </div>
  );
}

interface DuplicateChoiceProps {
  importId: string;
  question: ImportQuestion;
  existing: ImportQuestion;
  existingExams: string[];
}

function DuplicateChoice({ importId, question, existing, existingExams }: DuplicateChoiceProps) {
  const [decide, { isLoading, error, originalArgs }] = useDecideDuplicateMutation();
  const conflict = question.conflict_with_question_id !== null;
  const choose = (decision: 'same_question' | 'different_question') =>
    void decide({ importId, questionId: question.id, decision });

  return (
    <div className="space-y-3 rounded-lg bg-[var(--color-warning-bg)] p-3">
      <p className="text-sm font-semibold text-[var(--color-warning)]">
        {conflict
          ? 'প্রশ্নটি আগে থেকেই আছে, কিন্তু দুই জায়গায় উত্তর আলাদা।'
          : 'প্রায় একই রকম একটি প্রশ্ন আগে থেকেই আছে।'}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <PlainQuestion title="আগে থেকে আছে" question={existing} />
        <PlainQuestion title="এই পাতা থেকে" question={question} />
      </div>
      <ExamTags exams={existingExams} />
      {conflict ? (
        <p className="text-sm text-[var(--text-primary)]">
          এক করলে আগের উত্তরটিই থাকবে। সেটি ভুল হলে আগে{' '}
          <Link
            href={`/admin/questions/${existing.id}`}
            className="font-semibold text-[var(--color-primary-hover)] underline"
          >
            পুরোনো প্রশ্নটি ঠিক করুন
          </Link>
          ।
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          look="primary"
          busy={isLoading && originalArgs?.decision === 'same_question'}
          disabled={isLoading}
          onClick={() => choose('same_question')}
        >
          <GitMerge aria-hidden="true" className="h-4 w-4" />
          একই প্রশ্ন, এক করুন
        </Button>
        <Button
          busy={isLoading && originalArgs?.decision === 'different_question'}
          disabled={isLoading}
          onClick={() => choose('different_question')}
        >
          আলাদা প্রশ্ন, দুটোই রাখুন
        </Button>
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </div>
  );
}

interface ImportQuestionCardProps {
  importId: string;
  subjectId: string | null;
  question: ImportQuestion;
  exams: string[];
  /** The similar question found in the bank, while an editor still has to decide. */
  duplicate: { question: ImportQuestion; exams: string[] } | null;
}

export function ImportQuestionCard({
  importId,
  subjectId,
  question,
  exams,
  duplicate,
}: ImportQuestionCardProps) {
  // Only changed fields are kept here, so answers found on a later page still show up.
  const [edits, setEdits] = useState<Partial<Omit<ReviewQuestionPayload, 'action'>>>({});
  const [editing, setEditing] = useState(false);
  const [review, { isLoading, error, originalArgs }] = useReviewQuestionMutation();

  const stored = {
    subject_id: question.subject_id,
    topic_id: question.topic_id,
    question_text: question.question_text,
    options: question.options,
    correct_option: question.correct_option,
    explanation: question.explanation,
  };
  const value = { ...stored, ...edits };
  const changed = JSON.stringify(value) !== JSON.stringify(stored);
  const change = (patch: typeof edits) => setEdits((prev) => ({ ...prev, ...patch }));
  const isDraft = question.status === 'draft';
  const blocker = findPublishBlocker({ ...question, ...value });

  async function submit(action: ReviewQuestionPayload['action']) {
    const result = await review({ importId, questionId: question.id, input: { ...value, action } });
    if (!result.error) setEditing(false);
  }

  return (
    <article className={`${CARD} space-y-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold tabular-nums text-[var(--text-secondary)]">
          {question.source_q_no === null ? 'প্রশ্ন' : `প্রশ্ন ${toBanglaNumber(question.source_q_no)}`}
        </span>
        <StatusBadge status={question.status} />
        {isDraft && question.confidence !== null && question.confidence < LOW_CONFIDENCE ? (
          <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-warning)]">
            লেখা অস্পষ্ট ছিল, ছবির সাথে মেলান
          </span>
        ) : null}
        {isDraft ? (
          <button
            type="button"
            aria-label="প্রশ্ন সম্পাদনা"
            aria-pressed={editing}
            onClick={() => setEditing((prev) => !prev)}
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <Pencil aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {editing ? (
        <label className="block">
          <span className={LABEL}>প্রশ্ন</span>
          <textarea
            value={value.question_text}
            rows={2}
            onChange={(event) => change({ question_text: event.target.value })}
            className={TEXT_AREA}
          />
        </label>
      ) : (
        <p className="text-base font-semibold text-[var(--text-primary)]">{value.question_text}</p>
      )}

      <div role="radiogroup" aria-label="সঠিক উত্তর" className="grid gap-2 sm:grid-cols-2">
        {OPTION_KEYS.map(([key, label], index) => {
          const chosen = value.correct_option === key;
          return (
            <div key={key} className="flex items-center gap-2">
              <button
                type="button"
                role="radio"
                aria-checked={chosen}
                aria-label={`${label} সঠিক উত্তর`}
                disabled={!isDraft}
                onClick={() => change({ correct_option: key })}
                className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-left text-base ${
                  editing ? 'w-11 shrink-0 justify-center' : 'w-full'
                } ${
                  chosen
                    ? 'border-[var(--color-success)] bg-[var(--color-success-bg)] font-semibold text-[var(--color-success)]'
                    : 'border-[var(--border-default)] text-[var(--text-primary)] enabled:hover:bg-[var(--bg-muted)]'
                }`}
              >
                <span className="text-sm">{label}.</span>
                {editing ? null : value.options[index]}
              </button>
              {editing ? (
                <input
                  aria-label={`অপশন ${label}`}
                  value={value.options[index]}
                  onChange={(event) => {
                    const options: ReviewQuestionPayload['options'] = [...value.options];
                    options[index] = event.target.value;
                    change({ options });
                  }}
                  className={FIELD}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      {editing ? (
        <label className="block">
          <span className={LABEL}>ব্যাখ্যা (ঐচ্ছিক)</span>
          <textarea
            value={value.explanation ?? ''}
            rows={2}
            onChange={(event) => change({ explanation: event.target.value || null })}
            className={TEXT_AREA}
          />
        </label>
      ) : value.explanation ? (
        <p className="text-sm text-[var(--text-secondary)]">ব্যাখ্যা: {value.explanation}</p>
      ) : null}

      <ExamTags exams={exams} />

      {duplicate && question.needs_duplicate_review ? (
        <DuplicateChoice
          importId={importId}
          question={question}
          existing={duplicate.question}
          existingExams={duplicate.exams}
        />
      ) : null}

      {isDraft && !question.needs_duplicate_review ? (
        <>
          <TopicPicker topicId={value.topic_id} subjectId={subjectId} onChange={change} />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              look="primary"
              busy={isLoading && originalArgs?.input.action === 'publish'}
              disabled={blocker !== null || isLoading}
              onClick={() => submit('publish')}
            >
              প্রকাশ করুন
            </Button>
            <Button
              busy={isLoading && originalArgs?.input.action === 'save'}
              disabled={isLoading || !changed}
              onClick={() => submit('save')}
            >
              খসড়া সংরক্ষণ
            </Button>
            <Button look="danger" disabled={isLoading} onClick={() => submit('archive')}>
              বাদ দিন
            </Button>
            {blocker ? <p className="text-sm text-[var(--color-warning)]">{blocker}</p> : null}
          </div>
        </>
      ) : null}
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </article>
  );
}
