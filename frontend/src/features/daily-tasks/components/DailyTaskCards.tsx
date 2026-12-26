'use client';

import Link from 'next/link';
import { CalendarCheck2, Flame, Target } from 'lucide-react';
import { buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetTodayQuery } from '../api/dailyTasksApi';
import type { DailyTask } from '../types/dailyTasks.types';

const HEADING = 'flex items-center justify-between text-sm font-medium text-[var(--text-secondary)]';

export function ProgressBar({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="h-2 overflow-hidden rounded-full bg-[var(--bg-muted)]"
    >
      <div
        className="h-full rounded-full bg-[var(--color-primary)] transition-[width]"
        style={{ width: `${total === 0 ? 0 : (100 * done) / total}%` }}
      />
    </div>
  );
}

function TodayTask({ task, missed }: { task: DailyTask | null; missed: DailyTask | null }) {
  if (!task) {
    return (
      <p className="mt-2 text-base text-[var(--text-secondary)]">
        এখনো কোনো প্রশ্ন প্রকাশ হয়নি। প্রশ্ন এলে আজকের টাস্ক তৈরি হবে।
      </p>
    );
  }
  const total = task.question_ids.length;
  const done = task.answers.length;
  const right = task.answers.filter((a) => a.is_correct).length;
  return (
    <>
      <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
        {task.is_completed
          ? `শেষ! ${toBanglaNumber(done)}টির মধ্যে ${toBanglaNumber(right)}টি সঠিক`
          : `${toBanglaNumber(total)}টি প্রশ্নের ${toBanglaNumber(done)}টি হয়েছে`}
      </p>
      <div className="my-3">
        <ProgressBar done={task.is_completed ? total : done} total={total} label="আজকের টাস্ক" />
      </div>
      <div className="flex flex-wrap gap-2">
        {task.is_completed ? (
          <Link href="/practice" className={buttonClass('secondary')}>
            আরও প্র্যাকটিস করুন
          </Link>
        ) : (
          <Link href="/tasks/today" className={buttonClass('primary')}>
            {done === 0 ? 'শুরু করুন' : 'চালিয়ে যান'}
          </Link>
        )}
        {missed ? (
          <Link href="/tasks/today?day=yesterday" className={buttonClass('secondary')}>
            গতকালের টাস্ক
          </Link>
        ) : null}
      </div>
    </>
  );
}

/** Today's task, streak and running plan, for the dashboard. */
export function DailyTaskCards() {
  const { data, error } = useGetTodayQuery();
  if (error) {
    return <ErrorNote>{errorText(error, 'আজকের টাস্ক লোড করা যায়নি।')}</ErrorNote>;
  }
  if (!data) {
    return (
      <div aria-busy="true" className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-44 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        ))}
      </div>
    );
  }
  const { plan } = data;
  return (
    <section aria-label="আজ" className="grid gap-4 md:grid-cols-3">
      <div className={CARD}>
        <h2 className={HEADING}>
          আজকের টাস্ক
          <CalendarCheck2 aria-hidden="true" className="h-5 w-5 text-[var(--color-primary)]" />
        </h2>
        <TodayTask task={data.task} missed={data.missed} />
      </div>

      <div className={CARD}>
        <h2 className={HEADING}>
          টানা কত দিন
          <Flame aria-hidden="true" className="h-5 w-5 text-[var(--color-warning)]" />
        </h2>
        <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
          {toBanglaNumber(data.streak)} দিন
        </p>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {data.task && !data.task.is_completed && data.streak > 0
            ? 'আজকের টাস্ক শেষ করলে ধারাটা থাকবে।'
            : 'প্রতিদিন টাস্ক শেষ করলে সংখ্যাটা বাড়বে।'}
        </p>
      </div>

      <div className={CARD}>
        <h2 className={HEADING}>
          ফোকাস প্ল্যান
          <Target aria-hidden="true" className="h-5 w-5 text-[var(--color-accent-teal)]" />
        </h2>
        {plan ? (
          <>
            <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">{plan.title}</p>
            <p className="my-2 text-sm tabular-nums text-[var(--text-secondary)]">
              {plan.day === 0
                ? `${toBanglaNumber(plan.total_days)} দিনের প্ল্যান, শুরু আগামীকাল`
                : `${toBanglaNumber(plan.total_days)} দিনের মধ্যে ${toBanglaNumber(plan.day)} নম্বর দিন`}
            </p>
            <Link href={`/plans/${plan.id}`} className={buttonClass('secondary')}>
              অগ্রগতি দেখুন
            </Link>
          </>
        ) : (
          <>
            <p className="my-2 text-base text-[var(--text-secondary)]">
              কয়েক দিন শুধু একটি বিষয় বা টপিক পড়তে চান?
            </p>
            <Link href="/plans/new" className={buttonClass('secondary')}>
              প্ল্যান বানান
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
