'use client';

import Link from 'next/link';
import { Check, CircleHelp, Minus, TriangleAlert, type LucideIcon } from 'lucide-react';
import { buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { ShareBars } from '@/components/ui/ShareBars';
import { useGetTodayQuery } from '@/features/daily-tasks/api/dailyTasksApi';
import { StartTestButton } from '@/features/tests/components/StartTestButton';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetProgressQuery } from '../api/progressApi';
import type { ProgressReport } from '../types/progress.types';
import { topicLevel, type TopicLevel } from '../utils/topicLevel';
import { WeeklyTrend } from './WeeklyTrend';

const MISTAKES_PER_TEST = 25;

const LEVEL: Record<TopicLevel, { label: string; icon: LucideIcon; className: string }> = {
  good: {
    label: 'ভালো',
    icon: Check,
    className: 'bg-[var(--color-success-bg)] text-[var(--color-success)]',
  },
  middle: {
    label: 'মাঝারি',
    icon: Minus,
    className: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  },
  weak: {
    label: 'দুর্বল',
    icon: TriangleAlert,
    className: 'bg-[var(--color-error-bg)] text-[var(--color-error)]',
  },
  unknown: {
    label: 'আরও প্রশ্ন দরকার',
    icon: CircleHelp,
    className: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]',
  },
};

function TopicList({ topics }: { topics: ProgressReport['topics'] }) {
  return (
    <ul className="divide-y divide-[var(--border-default)]">
      {topics.map((topic) => {
        const level = topicLevel(topic);
        const { label, icon: Icon, className } = LEVEL[level];
        return (
          <li key={topic.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <Link
              href={`/practice/${topic.id}`}
              className="inline-flex min-h-[44px] min-w-40 flex-1 items-center text-base text-[var(--text-primary)] hover:underline"
            >
              {topic.name_bn}
            </Link>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums ${className}`}
            >
              <Icon aria-hidden="true" className="h-3.5 w-3.5" />
              {level === 'unknown'
                ? label
                : `${label}, ${toBanglaNumber(Math.round((100 * topic.correct) / topic.answered))}%`}
            </span>
            {level === 'weak' ? (
              <Link href={`/plans/new?topic=${topic.id}&days=10`} className={buttonClass('secondary')}>
                ১০ দিনের ফোকাস প্ল্যান
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className={CARD}>
      <dt className="text-sm text-[var(--text-secondary)]">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}

export function ProgressView() {
  const { data: report, error } = useGetProgressQuery();
  const { data: today } = useGetTodayQuery();

  if (error) return <ErrorNote>{errorText(error, 'অগ্রগতি লোড করা যায়নি।')}</ErrorNote>;
  if (!report) {
    return (
      <div aria-busy="true" className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      </div>
    );
  }
  const heading = 'text-lg font-semibold text-[var(--text-primary)]';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        আমার অগ্রগতি
      </h1>
      {report.answered === 0 ? (
        <div className={`${CARD} space-y-3`}>
          <p className="text-base text-[var(--text-secondary)]">
            এখনো কোনো প্রশ্নের উত্তর দেননি। উত্তর দিলে এখানে কোন টপিকে ভালো আর কোথায় দুর্বল, তা দেখা যাবে।
          </p>
          <Link href="/practice" className={buttonClass('primary')}>
            প্র্যাকটিস শুরু করুন
          </Link>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Fact label="টানা কত দিন" value={today ? `${toBanglaNumber(today.streak)} দিন` : '–'} />
            <Fact label="মোট উত্তর" value={toBanglaNumber(report.answered)} />
            <Fact label="আলাদা প্রশ্ন" value={toBanglaNumber(report.distinct_questions)} />
            <Fact
              label="গড়ে সঠিক"
              value={`${toBanglaNumber(Math.round((100 * report.correct) / report.answered))}%`}
            />
          </dl>

          <section className={`${CARD} space-y-3`}>
            <h2 className={heading}>ভুলের খাতা</h2>
            <p className="text-base text-[var(--text-primary)]">
              {report.mistakes === 0
                ? 'কোনো ভুল বাকি নেই। দারুণ!'
                : `${toBanglaNumber(report.mistakes)}টি প্রশ্ন এখনো আয়ত্তে আসেনি। পরপর দুবার সঠিক করলে খাতা থেকে সরে যাবে।`}
            </p>
            {report.mistakes > 0 ? (
              <StartTestButton
                request={{
                  source: 'mistakes',
                  question_count: Math.min(report.mistakes, MISTAKES_PER_TEST),
                }}
              >
                {toBanglaNumber(Math.min(report.mistakes, MISTAKES_PER_TEST))}টি ভুল প্রশ্ন আবার দিন
              </StartTestButton>
            ) : null}
            {report.repeated_total > 0 ? (
              <p className="text-base text-[var(--text-secondary)]">
                {toBanglaNumber(report.repeated_total)}টি বারবার আসা প্রশ্নের মধ্যে{' '}
                {toBanglaNumber(report.repeated_correct)}টি ঠিক করেছেন।
              </p>
            ) : null}
          </section>

          <section className={CARD}>
            <h2 className={`${heading} mb-3`}>বিষয় অনুযায়ী</h2>
            <ShareBars
              label="বিষয় অনুযায়ী সঠিক উত্তর"
              rows={report.subjects.map((s) => ({
                id: s.id,
                name: s.name_bn,
                correct: s.correct,
                total: s.answered,
              }))}
            />
          </section>

          <section className={CARD}>
            <h2 className={heading}>গত ৮ সপ্তাহ</h2>
            <WeeklyTrend weeks={report.weeks} />
          </section>

          <section className={CARD}>
            <h2 className={heading}>টপিক অনুযায়ী</h2>
            <TopicList topics={report.topics} />
          </section>
        </>
      )}
    </div>
  );
}
