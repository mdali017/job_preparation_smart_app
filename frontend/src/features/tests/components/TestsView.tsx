'use client';

import Link from 'next/link';
import { buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { TestTotals } from '@/features/progress/components/LearnerTotals';
import { formatBanglaTime } from '@/lib/date';
import { useListTestsQuery } from '../api/testsApi';
import { TEST_MODE_LABEL } from '../types/tests.types';
import { StartTestButton } from './StartTestButton';

export function TestsView() {
  const { data: tests, error } = useListTestsQuery();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        টেস্ট
      </h1>
      <div className="flex flex-wrap gap-2">
        <Link href="/tests/new" className={buttonClass('primary')}>
          নতুন টেস্ট বানান
        </Link>
        <StartTestButton look="secondary" request={{ question_count: 10 }}>
          ঝটপট ১০টি প্রশ্ন
        </StartTestButton>
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      {!tests && !error ? (
        <div aria-busy="true" className="h-24 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      ) : null}
      {tests?.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>এখনো কোনো টেস্ট দেননি।</p>
      ) : null}
      {tests?.some((test) => test.status !== 'in_progress') ? <TestTotals /> : null}
      <ul className="space-y-3">
        {tests?.map((test) => {
          const open = test.status === 'in_progress';
          return (
            <li key={test.id}>
              <Link
                href={`/tests/${test.id}/${open ? 'run' : 'result'}`}
                className={`${CARD} flex items-center justify-between gap-3 hover:border-[var(--color-primary-border)]`}
              >
                <span>
                  <span className="block text-base font-semibold text-[var(--text-primary)]">
                    {test.title}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-secondary)]">
                    <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-semibold">
                      {TEST_MODE_LABEL[test.mode]}
                    </span>
                    {toBanglaNumber(test.total_questions)}টি প্রশ্ন · {formatBanglaTime(test.created_at)}
                  </span>
                </span>
                <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--color-primary-hover)]">
                  {open
                    ? 'চালিয়ে যান'
                    : test.final_score === null
                      ? 'ফলাফল'
                      : `${toBanglaNumber(test.final_score)}/${toBanglaNumber(test.total_questions)}`}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
