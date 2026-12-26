'use client';

import { Button, CARD, ErrorNote } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { formatBanglaTime } from '@/lib/date';
import { useListFeedbackInfiniteQuery } from '../api/feedbackApi';

export function FeedbackView() {
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListFeedbackInfiniteQuery();
  const items = data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">মতামত</h1>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      {!data && !error ? (
        <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      ) : null}
      {data && items.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>এখনো কোনো মতামত আসেনি।</p>
      ) : null}
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className={CARD}>
            <p className="whitespace-pre-line text-base text-[var(--text-primary)]">{item.message}</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {item.page_url}, {formatBanglaTime(item.created_at)}
            </p>
          </li>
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
