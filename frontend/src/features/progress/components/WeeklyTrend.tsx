'use client';

import { useState } from 'react';
import { toBanglaNumber } from '@/lib/banglaNumber';
import type { ProgressReport } from '../types/progress.types';

/** About the width of a phone card, so the labels keep their size there. */
const WIDTH = 340;
const HEIGHT = 170;
const PAD = { top: 12, right: 12, bottom: 26, left: 44 };
const GRID = [0, 50, 100];

type Week = ProgressReport['weeks'][number];
const percentOf = (week: Week) => Math.round((100 * week.correct) / week.answered);
const nameOf = (week: Week) =>
  week.ago === 0 ? 'এই সপ্তাহ' : `${toBanglaNumber(week.ago)} সপ্তাহ আগে`;

/** Share of right answers per week. Weeks without answers leave a gap instead of a zero. */
export function WeeklyTrend({ weeks }: { weeks: readonly Week[] }) {
  const [active, setActive] = useState<number | null>(null);
  const step = (WIDTH - PAD.left - PAD.right) / Math.max(1, weeks.length - 1);
  const x = (index: number) => PAD.left + index * step;
  const y = (percent: number) =>
    PAD.top + (1 - percent / 100) * (HEIGHT - PAD.top - PAD.bottom);

  const line = weeks
    .map((week, index) => {
      if (week.answered === 0) return '';
      const starts = index === 0 || weeks[index - 1]!.answered === 0;
      return `${starts ? 'M' : 'L'}${x(index)} ${y(percentOf(week))}`;
    })
    .join(' ');
  const shown = active === null ? null : weeks[active];

  return (
    <div>
      <p aria-live="polite" className="min-h-[1.7rem] text-sm text-[var(--text-secondary)]">
        {shown
          ? shown.answered === 0
            ? `${nameOf(shown)}: উত্তর দেননি`
            : `${nameOf(shown)}: ${toBanglaNumber(percentOf(shown))}% সঠিক (${toBanglaNumber(shown.answered)}টি উত্তর)`
          : 'একটি সপ্তাহে চাপ দিলে বিস্তারিত দেখাবে।'}
      </p>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="গত ৮ সপ্তাহে সঠিক উত্তরের হার" className="h-auto w-full max-w-xl">
        {GRID.map((percent) => (
          <g key={percent}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(percent)}
              y2={y(percent)}
              stroke="var(--border-default)"
            />
            <text x={PAD.left - 8} y={y(percent) + 4} textAnchor="end" fontSize="12" fill="var(--text-secondary)">
              {toBanglaNumber(percent)}%
            </text>
          </g>
        ))}
        <path d={line} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" />
        {weeks.map((week, index) =>
          week.answered === 0 ? null : (
            <circle
              key={week.ago}
              cx={x(index)}
              cy={y(percentOf(week))}
              r={active === index ? 6 : 4}
              fill="var(--color-primary)"
              stroke="var(--bg-surface)"
              strokeWidth="2"
            />
          )
        )}
        <text x={PAD.left} y={HEIGHT - 6} fontSize="12" fill="var(--text-secondary)">
          {nameOf(weeks[0]!)}
        </text>
        <text x={WIDTH - PAD.right} y={HEIGHT - 6} textAnchor="end" fontSize="12" fill="var(--text-secondary)">
          এই সপ্তাহ
        </text>
        {weeks.map((week, index) => (
          <rect
            key={week.ago}
            x={x(index) - step / 2}
            y={0}
            width={step}
            height={HEIGHT}
            fill="transparent"
            onPointerEnter={() => setActive(index)}
            onPointerDown={() => setActive(index)}
          />
        ))}
      </svg>
      <details className="text-sm text-[var(--text-secondary)]">
        <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[var(--color-primary-hover)]">
          তালিকায় দেখুন
        </summary>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="py-1 font-semibold">সপ্তাহ</th>
              <th className="py-1 text-right font-semibold">উত্তর</th>
              <th className="py-1 text-right font-semibold">সঠিক</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.ago} className="border-t border-[var(--border-default)]">
                <td className="py-1">{nameOf(week)}</td>
                <td className="py-1 text-right tabular-nums">{toBanglaNumber(week.answered)}</td>
                <td className="py-1 text-right tabular-nums">
                  {week.answered === 0 ? '–' : `${toBanglaNumber(percentOf(week))}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
