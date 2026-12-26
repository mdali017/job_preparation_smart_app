'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QuestionPlayer } from '@/components/question/QuestionPlayer';
import { Button, CARD, ErrorNote } from '@/components/ui/formControls';
import { ShareBars } from '@/components/ui/ShareBars';
import { TopicReviewCards } from '@/features/articles/components/TopicReviewCards';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import {
  useCreateMistakesTestMutation,
  useGetTestQuestionsQuery,
  useGetTestStateQuery,
} from '../api/testsApi';
import type { TestItem, TestState } from '../types/tests.types';

const PAGE = 10;

type Filter = 'all' | 'wrong' | 'skipped' | 'marked';
const FILTERS: Array<{ value: Filter; label: string; keep: (item: TestItem) => boolean }> = [
  { value: 'wrong', label: 'ভুল', keep: (item) => item.is_correct === false },
  { value: 'skipped', label: 'বাদ দেওয়া', keep: (item) => item.selected_option === null },
  { value: 'marked', label: 'চিহ্ন দেওয়া', keep: (item) => item.marked },
  { value: 'all', label: 'সব', keep: () => true },
];

function minutesText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = toBanglaNumber(seconds % 60);
  return minutes > 0 ? `${toBanglaNumber(minutes)} মিনিট ${rest} সেকেন্ড` : `${rest} সেকেন্ড`;
}

function ReviewList({ state }: { state: TestState }) {
  const [filter, setFilter] = useState<Filter>('wrong');
  const [page, setPage] = useState(0);
  const keep = FILTERS.find((f) => f.value === filter)!.keep;
  const items = state.items.filter(keep);
  const shown = items.slice(page * PAGE, (page + 1) * PAGE);
  const { currentData: questions, error } = useGetTestQuestionsQuery(
    { testId: state.id, numbers: shown.map((item) => item.order_no) },
    { skip: shown.length === 0 }
  );

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">উত্তর মিলিয়ে দেখুন</h2>
      <div role="group" aria-label="কোন প্রশ্নগুলো" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => {
              setFilter(item.value);
              setPage(0);
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary)] aria-pressed:text-white"
          >
            {item.label} ({toBanglaNumber(state.items.filter(item.keep).length)})
          </button>
        ))}
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      {items.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>এখানে কোনো প্রশ্ন নেই।</p>
      ) : null}
      {shown.length > 0 && !questions && !error ? (
        <div aria-busy="true" className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      ) : null}
      <ol className="space-y-4">
        {questions?.map((question) => (
          <li key={question.question_id}>
            <QuestionPlayer
              number={question.order_no}
              question={{ ...question, id: question.question_id, exams: [] }}
              mode="exam"
              selected={state.items[question.order_no - 1]?.selected_option ?? null}
              answer={question}
            />
          </li>
        ))}
      </ol>
      {items.length > PAGE ? (
        <div className="flex items-center gap-3">
          <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
            আগের
          </Button>
          <span className="text-sm tabular-nums text-[var(--text-secondary)]">
            {toBanglaNumber(page + 1)}/{toBanglaNumber(Math.ceil(items.length / PAGE))}
          </span>
          <Button disabled={(page + 1) * PAGE >= items.length} onClick={() => setPage(page + 1)}>
            পরের
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export function TestResultView({ testId }: { testId: string }) {
  const router = useRouter();
  const { data: state, error } = useGetTestStateQuery(testId);
  const [createMistakes, mistakes] = useCreateMistakesTestMutation();
  const stillOpen = state?.status === 'in_progress';
  useEffect(() => {
    if (stillOpen) router.replace(`/tests/${testId}/run`);
  }, [stillOpen, router, testId]);

  if (error) return <ErrorNote>{errorText(error, 'ফলাফল লোড করা যায়নি।')}</ErrorNote>;
  const result = state?.result;
  if (!state || !result) {
    return <div aria-busy="true" className="h-96 animate-pulse rounded-xl bg-[var(--bg-muted)]" />;
  }

  async function handleMistakes() {
    const { data } = await createMistakes(testId);
    if (data) router.push(`/tests/${data.id}/run`);
  }

  const facts: Array<[string, string]> = [
    ['সঠিক', toBanglaNumber(result.correct_count)],
    ['ভুল', toBanglaNumber(result.wrong_count)],
    ['বাদ', toBanglaNumber(result.skipped_count)],
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className={`${CARD} space-y-4`}>
        <div>
          <h1 className="text-xl font-bold leading-[1.35] text-[var(--text-primary)]">{state.title}</h1>
          {state.status === 'expired' ? (
            <p className="text-sm text-[var(--text-secondary)]">সময় শেষ হওয়ায় নিজে থেকে জমা হয়েছে।</p>
          ) : null}
        </div>
        <p className="text-[var(--text-primary)]">
          <span className="text-4xl font-bold tabular-nums text-[var(--color-primary)]">
            {toBanglaNumber(result.final_score)}
          </span>
          <span className="text-lg tabular-nums text-[var(--text-secondary)]">
            {' '}
            / {toBanglaNumber(result.total_questions)}
          </span>
        </p>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-[var(--bg-muted)] p-3">
              <dd className="text-xl font-bold tabular-nums text-[var(--text-primary)]">{value}</dd>
              <dt className="text-sm text-[var(--text-secondary)]">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="text-sm text-[var(--text-secondary)]">
          সময় লেগেছে {minutesText(result.time_spent_seconds)}
          {result.negative_marks > 0
            ? `, ভুলের জন্য কাটা গেছে ${toBanglaNumber(result.negative_marks)}`
            : ''}
        </p>
        {result.wrong_count > 0 ? (
          <Button look="primary" busy={mistakes.isLoading || mistakes.isSuccess} onClick={() => void handleMistakes()}>
            ভুল প্রশ্ন নিয়ে নতুন টেস্ট
          </Button>
        ) : null}
        <ErrorNote>{mistakes.error ? errorText(mistakes.error) : null}</ErrorNote>
      </section>

      <section className={CARD}>
        <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">বিষয় অনুযায়ী</h2>
        <ShareBars
          label="বিষয় অনুযায়ী সঠিক উত্তর"
          rows={result.subject_breakdown.map((s) => ({
            id: s.id,
            name: s.name_bn,
            correct: s.correct,
            total: s.total,
          }))}
        />
      </section>

      <TopicReviewCards topics={result.topic_breakdown} />
      <ReviewList state={state} />
    </div>
  );
}
