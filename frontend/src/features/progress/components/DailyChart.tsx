'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetDailyActivityQuery } from '../api/progressApi';
import type { DayActivity } from '../types/progress.types';
import { longDay, niceTop, shortDate, weekday } from '../utils/dailyChart';

const RANGES = [7, 30] as const;

function describeDay({ day, answered, correct }: DayActivity, isToday: boolean): string {
  const name = isToday ? 'আজ' : longDay(day);
  if (answered === 0) return `${name}: ${isToday ? 'এখনো উত্তর দেননি' : 'উত্তর দেননি'}`;
  const percent = toBanglaNumber(Math.round((100 * correct) / answered));
  return `${name}: ${toBanglaNumber(answered)}টি উত্তর, ${toBanglaNumber(correct)}টি সঠিক (${percent}%)`;
}

function Legend({ goal }: { goal: number }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 text-sm text-[var(--text-secondary)]">
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-sm bg-[var(--color-primary)]" /> সঠিক
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-sm bg-[var(--color-warning)]" /> ভুল
      </li>
      <li className="flex items-center gap-1.5">
        <span className="w-5 border-t-2 border-dashed border-[var(--text-muted)]" /> লক্ষ্য দিনে{' '}
        {toBanglaNumber(goal)}টি
      </li>
    </ul>
  );
}

function Bars({ days, goal }: { days: DayActivity[]; goal: number }) {
  const last = days.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const columns = useRef<HTMLDivElement>(null);
  const active = picked ?? last;
  const top = niceTop(Math.max(goal, ...days.map((day) => day.answered)));
  const heightOf = (value: number) => `${(100 * value) / top}%`;
  const width = days.length <= 7 ? 'w-3/5 max-w-12' : 'w-3/5 max-w-6';
  // Every day in a week has room for its name; in a month only every seventh date has.
  const labelOf = (index: number) => {
    if (index === last) return 'আজ';
    if (days.length <= 7) return weekday(days[index]!.day);
    return (last - index) % 7 === 0 ? shortDate(days[index]!.day) : null;
  };

  function handleKey(event: KeyboardEvent) {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const next = active + step;
    if (step === 0 || next < 0 || next > last) return;
    event.preventDefault();
    setPicked(next);
    columns.current?.querySelectorAll('button')[next]?.focus();
  }

  return (
    <>
      <p aria-live="polite" className="min-h-[1.7rem] text-base font-semibold text-[var(--text-primary)]">
        {describeDay(days[active]!, active === last)}
      </p>
      <div className="mt-3 flex gap-2 pb-6">
        <div aria-hidden="true" className="relative h-44 w-7 shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">
          {[0, top / 2, top].map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: heightOf(tick) }}>
              {toBanglaNumber(tick)}
            </span>
          ))}
        </div>
        <div className="relative h-44 min-w-0 flex-1">
          {[0, top / 2, top].map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-[var(--border-default)]"
              style={{ bottom: heightOf(tick) }}
            />
          ))}
          <div
            ref={columns}
            role="group"
            aria-label="প্রতিদিনের উত্তর"
            className="absolute inset-0 flex"
            onKeyDown={handleKey}
            onPointerLeave={() => setPicked(null)}
          >
            {days.map((day, index) => (
              <button
                key={day.day}
                type="button"
                tabIndex={index === active ? 0 : -1}
                aria-label={describeDay(day, index === last)}
                aria-pressed={index === active}
                onPointerEnter={() => setPicked(index)}
                onFocus={() => setPicked(index)}
                onClick={() => setPicked(index)}
                className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t-md aria-pressed:bg-[var(--color-primary-soft)]"
              >
                {day.answered > day.correct ? (
                  <span
                    className={`${width} rounded-t bg-[var(--color-warning)]`}
                    style={{ height: heightOf(day.answered - day.correct) }}
                  />
                ) : null}
                {day.correct > 0 ? (
                  <span
                    className={`${width} bg-[var(--color-primary)] ${
                      day.answered > day.correct ? 'border-t-2 border-[var(--bg-surface)]' : 'rounded-t'
                    }`}
                    style={{ height: heightOf(day.correct) }}
                  />
                ) : null}
                <span className="absolute top-full mt-1.5 whitespace-nowrap text-xs text-[var(--text-secondary)]">
                  {labelOf(index)}
                </span>
              </button>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-[var(--text-muted)]"
            style={{ bottom: heightOf(goal) }}
          />
        </div>
      </div>
    </>
  );
}

/** Answers per day against the daily goal, right and wrong on top of each other. */
export function DailyChart({ goal }: { goal: number }) {
  const { data, error } = useGetDailyActivityQuery();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);

  if (error) return <ErrorNote>{errorText(error, 'গ্রাফটি লোড করা যায়নি।')}</ErrorNote>;
  if (!data) {
    return <div aria-busy="true" className="h-[27.3rem] animate-pulse rounded-xl bg-[var(--bg-muted)] sm:h-[25.8rem]" />;
  }
  const days = data.slice(-range);

  return (
    <section aria-labelledby="daily-chart" className={CARD}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="daily-chart" className="text-lg font-semibold leading-[1.35] text-[var(--text-primary)]">
          দিন অনুযায়ী অনুশীলন
        </h2>
        <div role="group" aria-label="কত দিনের" className="flex rounded-lg bg-[var(--bg-muted)] p-1">
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className="min-h-[44px] rounded-md px-4 text-sm font-semibold text-[var(--text-secondary)] aria-pressed:bg-[var(--bg-surface)] aria-pressed:text-[var(--color-primary-hover)] aria-pressed:shadow-xs"
            >
              {toBanglaNumber(value)} দিন
            </button>
          ))}
        </div>
      </div>
      <Bars key={range} days={days} goal={goal} />
      <Legend goal={goal} />
      <details className="text-sm text-[var(--text-secondary)]">
        <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[var(--color-primary-hover)]">
          তালিকায় দেখুন
        </summary>
        <table className="w-full max-w-md text-left">
          <thead>
            <tr>
              <th className="py-1 font-semibold">দিন</th>
              <th className="py-1 text-right font-semibold">উত্তর</th>
              <th className="py-1 text-right font-semibold">সঠিক</th>
              <th className="py-1 text-right font-semibold">ভুল</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((day) => (
              <tr key={day.day} className="border-t border-[var(--border-default)] tabular-nums">
                <td className="py-1">{longDay(day.day)}</td>
                <td className="py-1 text-right">{toBanglaNumber(day.answered)}</td>
                <td className="py-1 text-right">{toBanglaNumber(day.correct)}</td>
                <td className="py-1 text-right">{toBanglaNumber(day.answered - day.correct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
