'use client';

import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Flag, Loader2, X } from 'lucide-react';
import { CARD } from '@/components/ui/formControls';
import {
  useGetBookmarksQuery,
  useGetRelatedQuestionsQuery,
  useSetBookmarkMutation,
  useSubmitPracticeAnswerMutation,
  type AnswerResult,
} from '@/features/practice/api/practiceApi';
import type { LearnerQuestion } from '@/features/practice/types/practice.types';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { randomId } from '@/lib/randomId';
import type { ExplanationSource, OptionKey } from '@/types/database.types';
import { OPTION_KEYS } from './PlainQuestion';
import { RepeatBadge } from './RepeatBadge';
import { ReportForm } from './ReportForm';

function RelatedQuestions({ questionId }: { questionId: string }) {
  const { data = [] } = useGetRelatedQuestionsQuery(questionId);
  if (data.length === 0) return null;
  return (
    <details className="text-sm text-[var(--text-secondary)]">
      <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-[var(--color-primary-hover)]">
        সম্পর্কিত প্রশ্ন ({toBanglaNumber(data.length)}টি)
      </summary>
      <ul className="list-disc space-y-1 pl-5 text-base">
        {data.map((question) => (
          <li key={question.id}>{question.question_text}</li>
        ))}
      </ul>
    </details>
  );
}

function BookmarkButton({ questionId }: { questionId: string }) {
  const { data: bookmarks } = useGetBookmarksQuery();
  const [setBookmark] = useSetBookmarkMutation();
  const saved = bookmarks?.includes(questionId) ?? false;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label="বুকমার্ক"
      disabled={!bookmarks}
      onClick={() => void setBookmark({ questionId, saved: !saved })}
      className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--color-primary)] hover:bg-[var(--bg-muted)]"
    >
      <Bookmark aria-hidden="true" className="h-5 w-5" fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

interface QuestionPlayerProps {
  number: number;
  question: LearnerQuestion;
  /** `exam` only marks the choice; the answer stays hidden until the test is submitted. */
  mode?: 'practice' | 'exam';
  /** Set for a daily task: its answers belong to the task and cannot be given twice. */
  taskId?: string;
  /** The marked option in exam mode. */
  selected?: OptionKey | null;
  /** In exam mode: the answer, once it may be shown. The options are locked from then on. */
  answer?: {
    correct_option: OptionKey | null;
    explanation: string | null;
    explanation_source: ExplanationSource | null;
  } | null;
  onSelect?: (option: OptionKey) => void;
  onAnswer?: (result: AnswerResult) => void;
}

/** One MCQ, used by topic practice, daily tasks and tests. */
export function QuestionPlayer({
  number,
  question,
  mode = 'practice',
  taskId,
  selected = null,
  answer = null,
  onSelect,
  onAnswer,
}: QuestionPlayerProps) {
  const [submit, { data, isLoading, error, reset }] = useSubmitPracticeAnswerMutation();
  const [chosen, setChosen] = useState<OptionKey | null>(null);
  const [reporting, setReporting] = useState(false);
  // Pressing twice sends the same try, which the server stores once.
  const tryId = useRef<string | null>(null);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const isExam = mode === 'exam';
  const marked = isExam ? selected : chosen;
  const result = isExam
    ? answer?.correct_option
      ? { ...answer, is_correct: answer.correct_option === selected }
      : undefined
    : data;

  async function handleChoose(option: OptionKey) {
    if (isExam) {
      onSelect?.(option);
      return;
    }
    setChosen(option);
    tryId.current ??= taskId ?? randomId();
    const response = await submit({
      questionId: question.id,
      option,
      timeMs: Date.now() - shownAt.current,
      source: taskId ? 'daily_task' : 'practice',
      sessionId: tryId.current,
    });
    if (response.data) onAnswer?.(response.data);
  }

  function handleRetry() {
    tryId.current = null;
    shownAt.current = Date.now();
    setChosen(null);
    reset();
  }

  function optionClass(key: OptionKey): string {
    if (result?.correct_option === key) {
      return 'border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)] font-semibold';
    }
    if (result && marked === key) {
      return 'border-[var(--color-error)] bg-[var(--color-error-bg)] text-[var(--color-error)]';
    }
    if (marked === key) {
      return 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--text-primary)]';
    }
    return 'border-[var(--border-default)] text-[var(--text-primary)] enabled:hover:border-[var(--color-primary)] enabled:hover:bg-[var(--color-primary-soft)]';
  }

  return (
    <article className={CARD}>
      {question.passage ? (
        <p className="mb-2 whitespace-pre-line text-sm text-[var(--text-secondary)]">
          {question.passage}
        </p>
      ) : null}
      <div className="flex items-start gap-2">
        <p className="flex-1 whitespace-pre-line text-base font-semibold leading-[1.75] text-[var(--text-primary)] md:text-lg">
          <span className="tabular-nums">{toBanglaNumber(number)}.</span> {question.question_text}
        </p>
        {isExam && !result ? null : <BookmarkButton questionId={question.id} />}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {OPTION_KEYS.map(([key, label], index) => (
          <button
            key={key}
            type="button"
            aria-pressed={marked === key}
            disabled={isLoading || result !== undefined}
            onClick={() => void handleChoose(key)}
            className={`flex min-h-[48px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-base ${optionClass(key)}`}
          >
            <span className="text-sm">{label}.</span>
            <span className="flex-1">{question.options[index]}</span>
            <span className="h-5 w-5 shrink-0">
              {isLoading && chosen === key ? (
                <Loader2 aria-label="মেলানো হচ্ছে" className="h-5 w-5 animate-spin" />
              ) : result?.correct_option === key ? (
                <Check aria-label="সঠিক উত্তর" className="h-5 w-5" />
              ) : result && marked === key ? (
                <X aria-label="আপনার উত্তর ভুল" className="h-5 w-5" />
              ) : null}
            </span>
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-3 space-y-2">
        {result ? (
          <>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {result.is_correct ? 'সঠিক হয়েছে।' : marked ? 'ভুল হয়েছে।' : 'উত্তর দেননি।'}
              {result.is_correct || taskId || isExam ? null : (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="ml-2 inline-flex min-h-[44px] items-center text-[var(--color-primary-hover)] underline"
                >
                  আবার চেষ্টা করুন
                </button>
              )}
            </p>
            {result.explanation ? (
              <p className="whitespace-pre-line text-base text-[var(--text-primary)]">
                <span className="font-semibold">
                  {result.explanation_source === 'ai' ? 'AI ব্যাখ্যা' : 'ব্যাখ্যা'}:
                </span>{' '}
                {result.explanation}
              </p>
            ) : null}
            <RelatedQuestions questionId={question.id} />
          </>
        ) : null}
        {error ? (
          <p className="text-sm text-[var(--color-error)]">{errorText(error, 'উত্তর জমা হয়নি।')}</p>
        ) : null}
      </div>

      {isExam && !result ? null : (
        <footer className="mt-2 flex flex-wrap items-start justify-between gap-2">
          <RepeatBadge exams={question.exams} />
          <button
            type="button"
            aria-expanded={reporting}
            onClick={() => setReporting((prev) => !prev)}
            className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--color-error)]"
          >
            <Flag aria-hidden="true" className="h-4 w-4" />
            ভুল রিপোর্ট করুন
          </button>
        </footer>
      )}
      {reporting ? (
        <ReportForm questionId={question.id} onClose={() => setReporting(false)} />
      ) : null}
    </article>
  );
}
