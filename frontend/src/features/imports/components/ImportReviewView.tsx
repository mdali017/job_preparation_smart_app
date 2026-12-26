'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { formatBanglaTime } from '@/lib/date';
import {
  useDecideExamNamesMutation,
  useGetImportQuery,
  usePublishQuestionsMutation,
} from '../api/importsApi';
import type { ImportDetail, ImportPage } from '../types/imports.types';
import { describeExam } from '@/lib/examNames';
import { countReview, findPublishBlocker, isReading } from '../utils/reviewRules';
import { useReviewShortcuts } from '../utils/reviewShortcuts';
import { ImportQuestionCard } from './ImportQuestionCard';
import { NoteSectionCard } from './NoteSectionCard';
import { PagePhoto } from './PagePhoto';
import { ReadPagePanel } from './ReadPagePanel';
import { Button, CARD, ErrorNote } from '@/components/ui/formControls';

const POLL_MS = 5000;

function PageTab({
  page,
  left,
  active,
  onSelect,
}: {
  page: ImportPage;
  left: number;
  active: boolean;
  onSelect: () => void;
}) {
  const label = page.printed_page_no ?? page.page_no;
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={onSelect}
      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold ${
        active
          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
      }`}
    >
      {page.printed_page_no === null ? 'ছবি' : 'পৃষ্ঠা'} {toBanglaNumber(label)}
      {page.status === 'processing' ? (
        <Loader2 aria-label="পড়া হচ্ছে" className="h-4 w-4 animate-spin" />
      ) : page.status === 'failed' ? (
        <AlertCircle aria-label="পড়া যায়নি" className="h-4 w-4" />
      ) : page.status === 'pending' ? (
        <span className="text-xs font-normal">পড়া বাকি</span>
      ) : left > 0 ? (
        <span className="text-xs font-normal">{toBanglaNumber(left)}টি বাকি</span>
      ) : (
        <CheckCircle2 aria-label="শেষ" className="h-4 w-4" />
      )}
    </button>
  );
}

/** The question is live already, so what the AI read about it needs a yes first. */
function ExamNamesChoice({
  importId,
  eventId,
  names,
}: {
  importId: string;
  eventId: string;
  names: string[];
}) {
  const [decide, { isLoading, error }] = useDecideExamNamesMutation();
  const choose = (accept: boolean) => void decide({ importId, eventId, accept });
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-[var(--color-warning-bg)] p-3">
      <p className="text-sm text-[var(--color-warning)]">
        পাতায় আরও লেখা: <span className="font-semibold">{names.join(' · ')}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={isLoading} onClick={() => choose(true)}>
          নামগুলো যোগ করুন
        </Button>
        <Button disabled={isLoading} onClick={() => choose(false)}>
          বাদ দিন
        </Button>
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </div>
  );
}

function PageResults({ detail, page }: { detail: ImportDetail; page: ImportPage }) {
  const { data: meta } = useGetQuestionMetadataQuery();
  const [publish, publishState] = usePublishQuestionsMutation();
  const [confirming, setConfirming] = useState(false);
  const { import: imp } = detail;

  const examsOf = (questionId: string) =>
    detail.appearances
      .filter((a) => a.question_id === questionId)
      .map((a) => describeExam(a, meta?.exams ?? [], meta?.editions ?? []));
  const findQuestion = (id: string | null) =>
    [...detail.questions, ...detail.matched_questions].find((q) => q.id === id);

  const sections = detail.sections.filter((s) => s.page_no === page.page_no);
  const questions = detail.questions.filter((q) => q.source_page_no === page.page_no);
  const pageEvents = detail.dedupe_events.filter((e) => e.source_page_no === page.page_no);
  const known = pageEvents.filter((e) => e.decision === 'same_question');
  const ready = questions.filter((q) => q.status === 'draft' && findPublishBlocker(q) === null);

  return (
    <div className="space-y-8">
      {page.issues.length > 0 ? (
        <section className="rounded-xl bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning)]">
          <h2 className="font-semibold">এগুলো ছবি থেকে পুরোটা পড়া যায়নি</h2>
          <ul className="mt-1 list-disc pl-5">
            {page.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
          <Link
            href="/admin/questions/new"
            className="mt-2 inline-flex min-h-[44px] items-center font-semibold underline"
          >
            হাতে প্রশ্ন যোগ করুন
          </Link>
        </section>
      ) : null}

      {known.length > 0 ? (
        <section className={CARD}>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            আগে থেকেই আছে ({toBanglaNumber(known.length)}টি)
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            এগুলো নতুন করে যোগ হয়নি। AI নতুন পরীক্ষার নাম পেলে সেটি যোগ হবে আপনি রাজি হলে।
          </p>
          <ul className="mt-2 divide-y divide-[var(--border-default)]">
            {known.map((event) => (
              <li key={event.id} className="py-2 text-sm">
                <Link
                  href={`/admin/questions/${event.question_id}`}
                  className="text-base text-[var(--text-primary)] hover:underline"
                >
                  {event.source_q_no === null ? '' : `${toBanglaNumber(event.source_q_no)}. `}
                  {findQuestion(event.question_id)?.question_text ?? 'প্রশ্নটি দেখুন'}
                </Link>
                <p className="text-[var(--text-secondary)]">{examsOf(event.question_id).join(' · ')}</p>
                {event.proposed_appearances ? (
                  <ExamNamesChoice
                    importId={imp.id}
                    eventId={event.id}
                    names={event.proposed_appearances.map((a) =>
                      describeExam(a, meta?.exams ?? [], meta?.editions ?? [])
                    )}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {sections.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">নোট</h2>
          {sections.map((section) => (
            <NoteSectionCard
              key={section.id}
              importId={imp.id}
              subjectId={imp.default_subject_id}
              section={section}
            />
          ))}
        </section>
      ) : null}

      {questions.length > 0 ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">প্রশ্ন</h2>
            {ready.length > 0 && !confirming ? (
              <Button
                look="primary"
                busy={publishState.isLoading}
                onClick={() => setConfirming(true)}
              >
                {toBanglaNumber(ready.length)}টি একসাথে প্রকাশ করুন
              </Button>
            ) : null}
          </div>
          {confirming && ready.length > 0 ? (
            <div role="alertdialog" aria-label="উত্তর মিলিয়ে নিন" className={`${CARD} space-y-3`}>
              <p className="text-base font-semibold text-[var(--text-primary)]">
                উত্তরগুলো ছবির সাথে মেলে তো?
              </p>
              <ul className="space-y-1 text-base text-[var(--text-primary)]">
                {ready.map((q) => (
                  <li key={q.id}>
                    {q.source_q_no === null ? '' : `${toBanglaNumber(q.source_q_no)}. `}
                    {q.question_text}{' '}
                    <span className="font-semibold text-[var(--color-success)]">
                      {q.options['abcd'.indexOf(q.correct_option ?? '')]}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  look="primary"
                  onClick={() => {
                    setConfirming(false);
                    void publish({ importId: imp.id, questionIds: ready.map((q) => q.id) });
                  }}
                >
                  মিলেছে, {toBanglaNumber(ready.length)}টি প্রকাশ করুন
                </Button>
                <Button onClick={() => setConfirming(false)}>ফিরে যান</Button>
              </div>
            </div>
          ) : null}
          <p className="hidden text-sm text-[var(--text-muted)] lg:block">
            কিবোর্ড: <kbd>J</kbd> পরের প্রশ্ন, <kbd>K</kbd> আগের প্রশ্ন, <kbd>A</kbd> প্রকাশ,{' '}
            <kbd>E</kbd> সম্পাদনা, <kbd>S</kbd> রেখে দিন
          </p>
          <ErrorNote>{publishState.error ? errorText(publishState.error) : null}</ErrorNote>
          {questions.map((question) => {
            const pending = pageEvents.find(
              (e) => e.question_id === question.id && e.decision === 'pending'
            );
            const existing = findQuestion(pending?.candidate_question_id ?? null);
            return (
              <ImportQuestionCard
                key={question.id}
                importId={imp.id}
                subjectId={imp.default_subject_id}
                question={question}
                exams={examsOf(question.id)}
                duplicate={existing ? { question: existing, exams: examsOf(existing.id) } : null}
              />
            );
          })}
        </section>
      ) : null}
    </div>
  );
}

export function ImportReviewView({ importId }: { importId: string }) {
  const [polling, setPolling] = useState(false);
  const { data: detail, error } = useGetImportQuery(importId, {
    pollingInterval: polling ? POLL_MS : 0,
  });
  const [selected, setSelected] = useState<number | null>(null);
  useReviewShortcuts();

  const reading = detail ? isReading(detail.import) : false;
  if (reading !== polling) setPolling(reading);

  if (!detail) {
    return error ? (
      <ErrorNote>{errorText(error, 'ইমপোর্টটি লোড করা যায়নি।')}</ErrorNote>
    ) : (
      <div className="grid gap-6 lg:grid-cols-2" aria-busy="true">
        <div className="h-[60vh] animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        <div className="h-[60vh] animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      </div>
    );
  }

  const { import: imp } = detail;
  // Printed order reads like the book, whatever order the photos were taken in.
  const pages = [...detail.pages].sort(
    (a, b) => (a.printed_page_no ?? a.page_no) - (b.printed_page_no ?? b.page_no)
  );
  const page = pages.find((p) => p.page_no === selected) ?? pages[0];
  const total = countReview(detail);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">
          {imp.title ?? 'ইমপোর্ট'}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {reading
            ? `পড়া হচ্ছে: ${toBanglaNumber(imp.total_pages)} পাতার মধ্যে ${toBanglaNumber(imp.done_pages)}টি শেষ`
            : `দেখা বাকি: ${toBanglaNumber(total.notesLeft)}টি নোট, ${toBanglaNumber(total.questionsLeft)}টি প্রশ্ন`}
          {total.alreadyInBank > 0
            ? ` · ${toBanglaNumber(total.alreadyInBank)}টি প্রশ্ন আগে থেকেই ছিল`
            : ''}
        </p>
      </header>

      {imp.error_message ? (
        <p className="rounded-lg bg-[var(--color-warning-bg)] px-3 py-2.5 text-sm text-[var(--color-warning)]">
          {imp.error_message}
          {imp.paused_until ? ` আবার শুরু: ${formatBanglaTime(imp.paused_until)}।` : ''}
        </p>
      ) : null}
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>

      <nav aria-label="পাতা" className="flex gap-2 overflow-x-auto pb-1">
        {pages.map((p) => {
          const { notesLeft, questionsLeft, examsLeft } = countReview(detail, p.page_no);
          return (
            <PageTab
              key={p.id}
              page={p}
              left={notesLeft + questionsLeft + examsLeft}
              active={p.id === page?.id}
              onSelect={() => setSelected(p.page_no)}
            />
          );
        })}
      </nav>

      {page ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="lg:sticky lg:top-20 lg:self-start">
            <PagePhoto key={page.id} page={page} />
          </div>
          <div className="space-y-6">
            {page.error_message ? <ErrorNote>{page.error_message}</ErrorNote> : null}
            {page.status === 'processing' ? (
              <p className={`${CARD} flex items-center gap-2 text-base`}>
                <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
                জেমিনি পাতাটি পড়ছে।
              </p>
            ) : (
              <ReadPagePanel key={`${page.id}-${page.status}`} imp={imp} page={page} />
            )}
            <PageResults detail={detail} page={page} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
