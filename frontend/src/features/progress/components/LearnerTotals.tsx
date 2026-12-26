'use client';

import Link from 'next/link';
import { CARD } from '@/components/ui/formControls';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetLearnerTotalsQuery } from '../api/progressApi';
import type { LearnerTotals } from '../types/progress.types';

type Figure = [label: string, value: (totals: LearnerTotals) => string];

const count = (value: number) => `${toBanglaNumber(value)}টি`;

const STUDY_FIGURES: Figure[] = [
  ['আজ উত্তর', (t) => count(t.today)],
  ['মোট উত্তর', (t) => count(t.answered)],
  // The same question may come back many times, so the total alone would promise too much.
  ['আলাদা প্রশ্ন', (t) => count(t.distinct_questions)],
];

const TEST_FIGURES: Figure[] = [
  ['টেস্ট দিয়েছেন', (t) => count(t.tests)],
  ['মোট প্রশ্ন', (t) => count(t.test_questions)],
  [
    'গড়ে সঠিক',
    (t) =>
      t.test_questions === 0
        ? '–'
        : `${toBanglaNumber(Math.round((100 * t.test_correct) / t.test_questions))}%`,
  ],
];

function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  const { data: totals, isLoading } = useGetLearnerTotalsQuery();
  return (
    <dl aria-label={label} aria-busy={isLoading} className={`${CARD} grid grid-cols-3 text-center`}>
      {figures.map(([name, value]) => (
        <div
          key={name}
          className="flex flex-col-reverse border-[var(--border-default)] px-1 not-first:border-l"
        >
          <dt className="text-sm text-[var(--text-secondary)]">{name}</dt>
          <dd className="text-xl font-bold tabular-nums text-[var(--text-primary)] sm:text-2xl">
            {totals ? value(totals) : '–'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Top of the dashboard; the details are one tap away. */
export function StudyTotals() {
  return (
    <Link href="/progress" className="block rounded-xl">
      <Figures label="আপনার অনুশীলন" figures={STUDY_FIGURES} />
    </Link>
  );
}

/** All finished tests together, above the list of them. */
export function TestTotals() {
  return <Figures label="সব টেস্ট মিলিয়ে" figures={TEST_FIGURES} />;
}
