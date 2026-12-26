'use client';

import { memo } from 'react';
import { Flag } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';

export interface PaletteItem {
  order_no: number;
  answered: boolean;
  marked: boolean;
}

interface PaletteButtonProps extends PaletteItem {
  current: boolean;
  onSelect: (orderNo: number) => void;
}

/** Memoised: with 200 questions only the changed number may render again. */
const PaletteButton = memo(function PaletteButton({
  order_no,
  answered,
  marked,
  current,
  onSelect,
}: PaletteButtonProps) {
  const number = toBanglaNumber(order_no);
  return (
    <button
      type="button"
      aria-current={current ? 'true' : undefined}
      aria-label={`প্রশ্ন ${number}, ${answered ? 'উত্তর দিয়েছেন' : 'উত্তর বাকি'}${marked ? ', পরে দেখবেন' : ''}`}
      onClick={() => onSelect(order_no)}
      className={`relative flex h-11 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums ${
        answered
          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
      } ${current ? 'outline-2 outline-offset-2 outline-[var(--color-primary)]' : ''}`}
    >
      {number}
      {marked ? (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-warning)] text-white">
          <Flag aria-hidden="true" className="h-2.5 w-2.5" />
        </span>
      ) : null}
    </button>
  );
});

interface QuestionPaletteProps {
  items: readonly PaletteItem[];
  current: number;
  onSelect: (orderNo: number) => void;
}

export function QuestionPalette({ items, current, onSelect }: QuestionPaletteProps) {
  return (
    <div>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-10 lg:grid-cols-5">
        {items.map((item) => (
          <PaletteButton
            key={item.order_no}
            {...item}
            current={item.order_no === current}
            onSelect={onSelect}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-sm bg-[var(--color-primary)]" />
          উত্তর দিয়েছেন
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-sm border border-[var(--border-strong)]" />
          বাকি
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-[var(--color-warning)]" />
          পরে দেখবেন
        </li>
      </ul>
    </div>
  );
}
