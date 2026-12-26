import type { OptionKey } from '@/types/database.types';

export const OPTION_KEYS = [
  ['a', 'ক'],
  ['b', 'খ'],
  ['c', 'গ'],
  ['d', 'ঘ'],
] as const;

interface PlainQuestionProps {
  title: string;
  question: { question_text: string; options: readonly string[]; correct_option: OptionKey | null };
}

/** A question with its answer marked, for staff who compare two copies. */
export function PlainQuestion({ title, question }: PlainQuestionProps) {
  return (
    <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
      <p className="text-xs font-semibold text-[var(--text-secondary)]">{title}</p>
      <p className="mt-1 text-base font-semibold text-[var(--text-primary)]">
        {question.question_text}
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {OPTION_KEYS.map(([key, label], index) => (
          <li
            key={key}
            className={
              question.correct_option === key
                ? 'font-semibold text-[var(--color-success)]'
                : 'text-[var(--text-secondary)]'
            }
          >
            {label}. {question.options[index]}
            {question.correct_option === key ? ' ✓' : ''}
          </li>
        ))}
      </ul>
      {question.correct_option ? null : (
        <p className="mt-1 text-xs text-[var(--text-muted)]">উত্তর দেওয়া নেই</p>
      )}
    </div>
  );
}
