'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { useGetTodayQuery } from '@/features/daily-tasks/api/dailyTasksApi';
import { ProgressBar } from '@/features/daily-tasks/components/DailyTaskCards';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { formatBanglaDate } from '@/lib/date';
import { useChangePlanStatusMutation, useGetPlanQuery } from '../api/focusPlansApi';
import { PLAN_STATUS_LABEL, type FocusPlanDetail } from '../types/focusPlans.types';

function improvementText(points: number): string {
  if (points === 0) return 'প্রথম ও শেষ দিনের স্কোর সমান';
  return `প্রথম দিনের চেয়ে ${toBanglaNumber(Math.abs(points))} পয়েন্ট ${points > 0 ? 'বেড়েছে' : 'কমেছে'}`;
}

function Summary({ detail: { plan, summary } }: { detail: FocusPlanDetail }) {
  return (
    <section className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">
        {plan.status === 'completed' ? 'প্ল্যান শেষ! আপনার ফলাফল' : 'এ পর্যন্ত ফলাফল'}
      </h2>
      {summary.average_score === null ? (
        <p className="text-base text-[var(--text-secondary)]">
          প্রথম টাস্কের উত্তর দিলে এখানে স্কোর দেখা যাবে।
        </p>
      ) : (
        <p className="text-base text-[var(--text-primary)]">
          <span className="text-2xl font-bold tabular-nums text-[var(--color-primary)]">
            {toBanglaNumber(summary.average_score)}%
          </span>{' '}
          গড়ে সঠিক
          {summary.improvement === null ? '' : `, ${improvementText(summary.improvement)}`}
        </p>
      )}
      {summary.weakest_topics.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-secondary)]">
            যে টপিকে আরও সময় দরকার
          </h3>
          <ul>
            {summary.weakest_topics.map((topic) => (
              <li key={topic.topic_id}>
                <Link
                  href={`/practice/${topic.topic_id}`}
                  className="flex min-h-[44px] items-center justify-between gap-3 text-base text-[var(--color-primary-hover)] underline"
                >
                  {topic.name_bn}
                  <span className="tabular-nums">{toBanglaNumber(topic.accuracy)}%</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function PlanDetailView({ planId }: { planId: string }) {
  const { data: detail, error } = useGetPlanQuery(planId);
  const { data: today } = useGetTodayQuery();
  const [changeStatus, change] = useChangePlanStatusMutation();
  const [confirming, setConfirming] = useState(false);

  if (error) return <ErrorNote>{errorText(error, 'প্ল্যানটি লোড করা যায়নি।')}</ErrorNote>;
  if (!detail) {
    return <div aria-busy="true" className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />;
  }
  const { plan, days } = detail;
  const finished = days.filter((day) => day.is_completed).length;
  const setStatus = (status: 'active' | 'paused' | 'cancelled') => {
    setConfirming(false);
    void changeStatus({ id: plan.id, status });
  };
  const open = plan.status === 'active' || plan.status === 'paused';
  // Today's task was already begun before this plan, so it stays as it was.
  const startsTomorrow =
    plan.status === 'active' && today?.task != null && today.task.study_plan_id !== plan.id;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-3">
        <p className="text-sm font-medium text-[var(--color-primary-hover)]">
          {PLAN_STATUS_LABEL[plan.status]}
        </p>
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
          {plan.title}
        </h1>
        <p className="text-base tabular-nums text-[var(--text-secondary)]">
          {toBanglaNumber(plan.total_days)} দিনের মধ্যে {toBanglaNumber(finished)} দিন শেষ, দিনে{' '}
          {toBanglaNumber(plan.questions_per_day)}টি প্রশ্ন
        </p>
        <ProgressBar done={finished} total={plan.total_days} label="প্ল্যানের অগ্রগতি" />
      </header>

      <div className="flex flex-wrap gap-2">
        {plan.status === 'active' ? (
          <>
            {startsTomorrow ? null : (
              <Link href="/tasks/today" className={buttonClass('primary')}>
                আজকের টাস্ক
              </Link>
            )}
            <Button disabled={change.isLoading} onClick={() => setStatus('paused')}>
              থামান
            </Button>
          </>
        ) : null}
        {plan.status === 'paused' ? (
          <Button look="primary" busy={change.isLoading} onClick={() => setStatus('active')}>
            আবার চালু করুন
          </Button>
        ) : null}
        {open && !confirming ? (
          <Button look="danger" disabled={change.isLoading} onClick={() => setConfirming(true)}>
            বাতিল করুন
          </Button>
        ) : null}
        {open ? null : (
          <Link href="/plans/new" className={buttonClass('primary')}>
            নতুন প্ল্যান শুরু করুন
          </Link>
        )}
      </div>
      {startsTomorrow ? (
        <p className="text-base text-[var(--text-secondary)]">
          আজকের টাস্ক আগেই শুরু করেছেন, তাই এই প্ল্যানের প্রশ্ন আসবে আগামীকাল থেকে।
        </p>
      ) : null}
      {confirming ? (
        <div role="alertdialog" aria-label="বাতিল নিশ্চিত করুন" className={`${CARD} space-y-3`}>
          <p className="text-base text-[var(--text-primary)]">
            বাতিল করলে প্ল্যানটি আর চালু করা যাবে না। আপনার উত্তরগুলো থেকে যাবে।
          </p>
          <div className="flex gap-2">
            <Button look="danger" onClick={() => setStatus('cancelled')}>
              হ্যাঁ, বাতিল করুন
            </Button>
            <Button onClick={() => setConfirming(false)}>না, রাখুন</Button>
          </div>
        </div>
      ) : null}
      <ErrorNote>{change.error ? errorText(change.error) : null}</ErrorNote>

      <Summary detail={detail} />

      {days.length > 0 ? (
        <section className={CARD}>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">দিন অনুযায়ী</h2>
          <ol className="mt-2 divide-y divide-[var(--border-default)]">
            {days.map((day, index) => (
              <li
                key={day.task_date}
                className="flex items-center justify-between gap-3 py-2.5 text-base text-[var(--text-primary)]"
              >
                <span>
                  দিন {toBanglaNumber(index + 1)}{' '}
                  <span className="text-sm text-[var(--text-secondary)]">
                    {formatBanglaDate(day.task_date)}
                  </span>
                </span>
                <span className="tabular-nums">
                  {day.answered === 0
                    ? 'উত্তর দেননি'
                    : `${toBanglaNumber(day.correct)}/${toBanglaNumber(day.answered)} সঠিক`}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
