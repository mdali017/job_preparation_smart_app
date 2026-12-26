'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';

/** "৩ বার এসেছে"; a tap lists the exams. One exam is shown by name at once. */
export function RepeatBadge({ exams }: { exams: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (exams.length === 0) return null;
  if (exams.length === 1) {
    return <p className="text-sm text-[var(--text-secondary)]">{exams[0]}</p>;
  }
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[44px] items-center"
      >
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-warning)]">
          {toBanglaNumber(exams.length)} বার এসেছে
          <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      <ul id={id} hidden={!open} className="list-disc pl-5 text-sm text-[var(--text-secondary)]">
        {exams.map((exam, index) => (
          <li key={`${exam}-${index}`}>{exam}</li>
        ))}
      </ul>
    </div>
  );
}
