'use client';

import { useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';
import type { OptionKey } from '@/types/database.types';
import { useSubmitPracticeAnswerMutation } from '../api/practiceApi';

const OPTION_KEYS = [
  ['a', 'ক'],
  ['b', 'খ'],
  ['c', 'গ'],
  ['d', 'ঘ'],
] as const;

interface PracticeQuestionCardProps {
  number: number;
  question: {
    id: string;
    passage: string | null;
    question_text: string;
    options: string[];
    repeat_count: number;
    exams: string[];
  };
}

/** One MCQ: tap an option, see at once whether it was right. */
export function PracticeQuestionCard({ number, question }: PracticeQuestionCardProps) {
  const [submit, { data: result, isLoading, isError, reset }] = useSubmitPracticeAnswerMutation();
  const [chosen, setChosen] = useState<OptionKey | null>(null);
  const shownAt = useRef<number | null>(null);

  function handleChoose(option: OptionKey) {
    setChosen(option);
    void submit({
      questionId: question.id,
      option,
      timeMs: shownAt.current === null ? 0 : Date.now() - shownAt.current,
    });
  }

  function optionClass(key: OptionKey): string {
    if (result?.correct_option === key) {
      return 'border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)] font-semibold';
    }
    if (result && chosen === key) {
      return 'border-[var(--color-error)] bg-[var(--color-error-bg)] text-[var(--color-error)]';
    }
    return 'border-[var(--border-default)] text-[var(--text-primary)] enabled:hover:border-[var(--color-primary)] enabled:hover:bg-[var(--color-primary-soft)]';
  }

  return (
    <li
      onPointerEnter={() => (shownAt.current ??= Date.now())}
      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5"
    >
      {question.passage ? (
        <p className="mb-2 text-sm text-[var(--text-secondary)]">{question.passage}</p>
      ) : null}
      <p className="text-base font-semibold text-[var(--text-primary)] sm:text-lg">
        <span className="tabular-nums">{toBanglaNumber(number)}.</span> {question.question_text}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {OPTION_KEYS.map(([key, label], index) => (
          <button
            key={key}
            type="button"
            disabled={isLoading || result !== undefined}
            onClick={() => handleChoose(key)}
            className={`flex min-h-[48px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-base ${optionClass(key)}`}
          >
            <span className="text-sm">{label}.</span>
            <span className="flex-1">{question.options[index]}</span>
            <span className="h-5 w-5 shrink-0">
              {isLoading && chosen === key ? (
                <Loader2 aria-label="মেলানো হচ্ছে" className="h-5 w-5 animate-spin" />
              ) : result?.correct_option === key ? (
                <Check aria-label="সঠিক উত্তর" className="h-5 w-5" />
              ) : result && chosen === key ? (
                <X aria-label="আপনার উত্তর ভুল" className="h-5 w-5" />
              ) : null}
            </span>
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {result ? (
          <p className="mt-3 text-base text-[var(--text-primary)]">
            <span className="font-semibold">{result.is_correct ? 'সঠিক।' : 'ভুল হয়েছে।'}</span>{' '}
            {result.explanation}
            {result.is_correct ? null : (
              <button
                type="button"
                onClick={() => {
                  setChosen(null);
                  reset();
                }}
                className="ml-1 inline-flex min-h-[44px] items-center font-semibold text-[var(--color-primary-hover)] underline"
              >
                আবার চেষ্টা করুন
              </button>
            )}
          </p>
        ) : null}
        {isError ? (
          <p className="mt-3 text-sm text-[var(--color-error)]">
            উত্তর জমা হয়নি। ইন্টারনেট দেখে আবার চাপ দিন।
          </p>
        ) : null}
      </div>

      {question.exams.length > 0 ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          {question.repeat_count > 1 ? (
            <span className="mr-2 inline-block rounded-full bg-[var(--color-warning-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-warning)]">
              {toBanglaNumber(question.repeat_count)} বার এসেছে
            </span>
          ) : null}
          {question.exams.join(' · ')}
        </p>
      ) : null}
    </li>
  );
}
