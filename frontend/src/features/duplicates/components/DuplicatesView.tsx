'use client';

import Link from 'next/link';
import { GitMerge } from 'lucide-react';
import { PlainQuestion } from '@/components/question/PlainQuestion';
import { RepeatBadge } from '@/components/question/RepeatBadge';
import { Button, CARD, ErrorNote } from '@/components/ui/formControls';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { describeExam } from '@/lib/examNames';
import { useDecidePairMutation, useListDuplicatesInfiniteQuery } from '../api/duplicatesApi';
import type { DuplicatePair, DuplicateQuestion, PairDecision } from '../types/duplicates.types';

function Side({ title, question }: { title: string; question: DuplicateQuestion }) {
  const { data: meta } = useGetQuestionMetadataQuery();
  return (
    <div className="space-y-1">
      <PlainQuestion title={title} question={question} />
      <RepeatBadge
        exams={question.exams.map((e) => describeExam(e, meta?.exams ?? [], meta?.editions ?? []))}
      />
      <Link
        href={`/admin/questions/${question.id}`}
        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--color-primary-hover)] underline"
      >
        প্রশ্নটি খুলুন
      </Link>
    </div>
  );
}

function PairCard({ pair }: { pair: DuplicatePair }) {
  const [decide, { isLoading, isSuccess, error, originalArgs }] = useDecidePairMutation();
  const locked = isLoading || isSuccess;
  const choose = (decision: PairDecision) => void decide({ eventId: pair.id, decision });
  const busy = (decision: PairDecision) => isLoading && originalArgs?.decision === decision;

  return (
    <li className={`${CARD} space-y-3`}>
      <p className="text-sm text-[var(--text-secondary)]">
        অর্থের মিল {toBanglaNumber(Math.round(pair.similarity * 100))}%
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <Side title="আগে থেকে আছে" question={pair.existing} />
        <Side title="নতুন" question={pair.question} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button look="primary" busy={busy('same_question')} disabled={locked} onClick={() => choose('same_question')}>
          <GitMerge aria-hidden="true" className="h-4 w-4" />
          একই প্রশ্ন, এক করুন
        </Button>
        <Button busy={busy('related')} disabled={locked} onClick={() => choose('related')}>
          আলাদা, তবে সম্পর্কিত
        </Button>
        <Button busy={busy('different_question')} disabled={locked} onClick={() => choose('different_question')}>
          আলাদা প্রশ্ন
        </Button>
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </li>
  );
}

export function DuplicatesView() {
  const { data, error, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListDuplicatesInfiniteQuery();
  const pairs = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">একই রকম প্রশ্ন</h1>
        <p className="mt-1 text-base text-[var(--text-secondary)]">
          এক করলে পুরোনো প্রশ্নটি থাকবে, আর নতুনটির পরীক্ষার নামগুলো তাতে যোগ হবে।
        </p>
      </header>
      <ErrorNote>{error ? errorText(error, 'তালিকাটি লোড করা যায়নি।') : null}</ErrorNote>
      {isLoading ? (
        <div aria-busy="true" className="space-y-4">
          <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        </div>
      ) : null}
      {data && pairs.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>
          মিলিয়ে দেখার মতো কোনো জোড়া বাকি নেই।
        </p>
      ) : null}
      <ul className="space-y-4">
        {pairs.map((pair) => (
          <PairCard key={pair.id} pair={pair} />
        ))}
      </ul>
      {hasNextPage ? (
        <Button busy={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          আরও দেখুন
        </Button>
      ) : null}
    </div>
  );
}
