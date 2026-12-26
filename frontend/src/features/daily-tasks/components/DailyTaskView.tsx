'use client';

import { useState } from 'react';
import Link from 'next/link';
import { QuestionPlayer } from '@/components/question/QuestionPlayer';
import { Button, buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { TopicReviewCards } from '@/features/articles/components/TopicReviewCards';
import {
  useGetLearnerQuestionsQuery,
  useGetPracticeTaxonomyQuery,
} from '@/features/practice/api/practiceApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useAppDispatch } from '@/store/hooks';
import { dailyTasksApi, useGetTodayQuery } from '../api/dailyTasksApi';
import type { DailyTask } from '../types/dailyTasks.types';
import { ProgressBar } from './DailyTaskCards';

function TaskSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="h-2 animate-pulse rounded-full bg-[var(--bg-muted)]" />
      <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
    </div>
  );
}

interface TaskResultProps {
  results: Record<string, boolean>;
  questions: ReadonlyArray<{ id: string; topic_id: string | null }>;
}

function TaskResult({ results, questions }: TaskResultProps) {
  const { data: taxonomy } = useGetPracticeTaxonomyQuery();
  const total = Object.keys(results).length;
  const right = Object.values(results).filter(Boolean).length;
  const topics = (taxonomy?.topics ?? []).map(({ id, name_bn }) => ({
    id,
    name_bn,
    wrong: questions.filter((q) => q.topic_id === id && results[q.id] === false).length,
  }));
  return (
    <div className="space-y-6">
      <ScoreCard right={right} total={total} />
      <TopicReviewCards topics={topics} />
    </div>
  );
}

function ScoreCard({ right, total }: { right: number; total: number }) {
  return (
    <section className={`${CARD} space-y-4 text-center`}>
      <h2 className="text-xl font-bold text-[var(--text-primary)]">টাস্ক শেষ!</h2>
      <p className="text-3xl font-bold tabular-nums text-[var(--color-primary)]">
        {toBanglaNumber(right)}/{toBanglaNumber(total)}
      </p>
      <p className="text-base text-[var(--text-secondary)]">
        {right === total
          ? 'সবগুলো সঠিক হয়েছে।'
          : 'ভুল প্রশ্নগুলো ১, ৩ ও ৭ দিন পরে আবার আসবে।'}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/dashboard" className={buttonClass('primary')}>
          ড্যাশবোর্ডে যান
        </Link>
        <Link href="/practice" className={buttonClass('secondary')}>
          আরও প্র্যাকটিস করুন
        </Link>
      </div>
    </section>
  );
}

function TaskRun({ task }: { task: DailyTask }) {
  const dispatch = useAppDispatch();
  const { data: questions, error } = useGetLearnerQuestionsQuery(task.question_ids);
  // Answers given on this screen; the ones from an earlier visit come with the task.
  const [results, setResults] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(task.answers.map((a) => [a.question_id, a.is_correct]))
  );
  /** The question on screen; it stays after its answer until "next" is pressed. */
  const [currentId, setCurrentId] = useState<string | null>(null);

  if (error) return <ErrorNote>{errorText(error, 'প্রশ্নগুলো লোড করা যায়নি।')}</ErrorNote>;
  if (!questions) return <TaskSkeleton />;

  const nextOpen = questions.find((q) => !(q.id in results));
  const current = questions.find((q) => q.id === currentId) ?? nextOpen;
  const done = Object.keys(results).length;
  const total = done + questions.filter((q) => !(q.id in results)).length;
  if (!current) return <TaskResult results={results} questions={questions} />;

  const answered = current.id in results;
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm tabular-nums text-[var(--text-secondary)]">
          {toBanglaNumber(total)}টির মধ্যে {toBanglaNumber(done)}টি হয়েছে
        </p>
        <ProgressBar done={done} total={total} label="টাস্কের অগ্রগতি" />
      </div>
      <QuestionPlayer
        key={current.id}
        number={task.question_ids.indexOf(current.id) + 1}
        question={current}
        taskId={task.id}
        onAnswer={(result) => {
          setCurrentId(current.id);
          setResults((prev) => ({ ...prev, [current.id]: result.is_correct }));
        }}
      />
      {answered ? (
        <div className="sticky bottom-0 -mx-4 border-t border-[var(--border-default)] bg-[var(--bg-page)] p-4 sm:static sm:mx-0 sm:border-0 sm:p-0">
          <Button
            look="primary"
            onClick={() => {
              setCurrentId(nextOpen?.id ?? null);
              // The streak on the dashboard has changed.
              if (!nextOpen) dispatch(dailyTasksApi.util.invalidateTags(['DailyTask', 'StudyPlan']));
            }}
          >
            {nextOpen ? 'পরের প্রশ্ন' : 'ফলাফল দেখুন'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function DailyTaskView({ day }: { day: 'today' | 'yesterday' }) {
  const { data, error } = useGetTodayQuery();
  const fresh = day === 'today' ? data?.task : data?.missed;
  // A finished task of yesterday leaves the answer from the server, but its result stays here.
  const [kept, setKept] = useState<DailyTask | null>(null);
  if (fresh && fresh.id !== kept?.id) setKept(fresh);
  const task = fresh ?? kept;

  if (error) return <ErrorNote>{errorText(error, 'আজকের টাস্ক লোড করা যায়নি।')}</ErrorNote>;
  if (!data) return <TaskSkeleton />;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
          {day === 'today' ? 'আজকের টাস্ক' : 'গতকালের টাস্ক'}
        </h1>
        {day === 'today' && data.plan && task?.study_plan_id === data.plan.id ? (
          <p className="mt-1 text-sm text-[var(--text-secondary)]">প্ল্যান: {data.plan.title}</p>
        ) : null}
      </header>
      {task ? (
        <TaskRun key={task.id} task={task} />
      ) : (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>
          {day === 'today'
            ? 'এখনো কোনো প্রশ্ন প্রকাশ হয়নি। প্রশ্ন এলে আজকের টাস্ক তৈরি হবে।'
            : 'গতকালের কোনো টাস্ক বাকি নেই।'}
        </p>
      )}
    </div>
  );
}
