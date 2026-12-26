'use client';

import Link from 'next/link';
import { BookOpen, ListChecks } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetPublishedTopicsQuery } from '../api/articleBookmarksApi';

interface TopicReviewCardsProps {
  topics: Array<{ id: string; name_bn: string; wrong: number }>;
}

/** After a test or task: the topics that went wrong, with their note when there is one. */
export function TopicReviewCards({ topics }: TopicReviewCardsProps) {
  const wrong = topics.filter((t) => t.wrong > 0).sort((a, b) => b.wrong - a.wrong);
  const { data: published } = useGetPublishedTopicsQuery(
    wrong.map((t) => t.id),
    { skip: wrong.length === 0 }
  );
  if (wrong.length === 0) return null;
  const link =
    'inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--color-primary-hover)] underline';

  return (
    <section>
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">এই টপিকগুলো আবার দেখুন</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {wrong.map((topic) => (
          <li
            key={topic.id}
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
          >
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {topic.name_bn}:{' '}
              <span className="text-[var(--color-error)]">{toBanglaNumber(topic.wrong)}টি ভুল</span>
            </p>
            <div className="flex flex-wrap gap-x-4">
              {published?.includes(topic.id) ? (
                <Link href={`/articles/${topic.id}`} className={link}>
                  <BookOpen aria-hidden="true" className="h-4 w-4" />
                  নোট পড়ুন
                </Link>
              ) : null}
              <Link href={`/practice/${topic.id}`} className={link}>
                <ListChecks aria-hidden="true" className="h-4 w-4" />
                প্র্যাকটিস করুন
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
