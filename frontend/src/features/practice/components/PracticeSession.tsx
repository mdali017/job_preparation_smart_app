'use client';

import { useEffect, useRef, useState } from 'react';
import { QuestionPlayer } from '@/components/question/QuestionPlayer';
import { Button, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { useListPracticeQuestionsInfiniteQuery } from '../api/practiceApi';
import type { PracticeFilter } from '../types/practice.types';

const FILTERS: Array<{ value: PracticeFilter; label: string; empty: string }> = [
  { value: 'all', label: 'সব', empty: 'এই টপিকে এখনো কোনো প্রশ্ন প্রকাশ হয়নি।' },
  { value: 'repeated', label: 'বারবার আসা', empty: 'দুই বা তার বেশি পরীক্ষায় আসা প্রশ্ন এখানে নেই।' },
  { value: 'new', label: 'এখনো দিইনি', empty: 'এই টপিকের সব প্রশ্নের উত্তর দিয়েছেন।' },
  { value: 'mistakes', label: 'আমার ভুল', empty: 'এই টপিকে ভুল উত্তর বাকি নেই।' },
  { value: 'bookmarked', label: 'বুকমার্ক', empty: 'এই টপিকের কোনো প্রশ্ন বুকমার্ক করেননি।' },
];

export function PracticeSession({ topicId }: { topicId: string }) {
  const [filter, setFilter] = useState<PracticeFilter>('all');
  const { data, error, isFetching, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListPracticeQuestionsInfiniteQuery({ topicId, filter });
  // While another filter loads, `data` is still the list of the previous one.
  const loading = isFetching && !isFetchingNextPage;
  const questions = data?.pages.flatMap((page) => page.items) ?? [];

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = end.current;
    if (!element || !hasNextPage || isFetchingNextPage) return;
    // Starts loading well before the learner reaches the last question.
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && void fetchNextPage(),
      { rootMargin: '800px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="কোন প্রশ্নগুলো" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary)] aria-pressed:text-white"
          >
            {item.label}
          </button>
        ))}
      </div>
      <ErrorNote>{error ? errorText(error, 'প্রশ্নগুলো লোড করা যায়নি।') : null}</ErrorNote>

      {loading ? (
        <div aria-busy="true" className="space-y-4">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          ))}
        </div>
      ) : questions.length === 0 && !error ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>
          {FILTERS.find((item) => item.value === filter)?.empty}
        </p>
      ) : (
        <ol className="space-y-4">
          {questions.map((question, index) => (
            <li key={question.id}>
              <QuestionPlayer number={index + 1} question={question} />
            </li>
          ))}
        </ol>
      )}
      <div ref={end} />
      {hasNextPage && !loading ? (
        <Button busy={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          আরও প্রশ্ন
        </Button>
      ) : null}
    </div>
  );
}
