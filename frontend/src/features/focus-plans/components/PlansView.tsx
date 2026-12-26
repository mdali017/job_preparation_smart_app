'use client';

import Link from 'next/link';
import { buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useListPlansQuery } from '../api/focusPlansApi';
import { PLAN_STATUS_LABEL } from '../types/focusPlans.types';

export function PlansView() {
  const { data: plans, error } = useListPlansQuery();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
          ফোকাস প্ল্যান
        </h1>
        <Link href="/plans/new" className={buttonClass('primary')}>
          নতুন প্ল্যান
        </Link>
      </div>
      <ErrorNote>{error ? errorText(error, 'প্ল্যানগুলো লোড করা যায়নি।') : null}</ErrorNote>
      {!plans && !error ? (
        <div aria-busy="true" className="h-24 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      ) : null}
      {plans?.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>
          এখনো কোনো প্ল্যান নেই। যেমন ১০ দিন শুধু বাংলা দিয়ে শুরু করতে পারেন।
        </p>
      ) : null}
      <ul className="space-y-3">
        {plans?.map((plan) => (
          <li key={plan.id}>
            <Link
              href={`/plans/${plan.id}`}
              className={`${CARD} flex items-center justify-between gap-3 hover:border-[var(--color-primary-border)]`}
            >
              <span>
                <span className="block text-base font-semibold text-[var(--text-primary)]">
                  {plan.title}
                </span>
                <span className="text-sm tabular-nums text-[var(--text-secondary)]">
                  {toBanglaNumber(plan.total_days)} দিন, দিনে {toBanglaNumber(plan.questions_per_day)}টি
                </span>
              </span>
              <span className="shrink-0 text-sm font-medium text-[var(--color-primary-hover)]">
                {PLAN_STATUS_LABEL[plan.status]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
