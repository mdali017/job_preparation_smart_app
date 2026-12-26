'use client';

import Link from 'next/link';
import { Bookmark } from 'lucide-react';
import { useGetArticleBookmarksQuery } from '../api/articleBookmarksApi';

/** Notes the learner put aside with "পরে পড়ব". */
export function SavedNotes({
  notes,
}: {
  notes: ReadonlyArray<{ article_id: string; topic_id: string; topic_name: string }>;
}) {
  const { data: saved = [] } = useGetArticleBookmarksQuery();
  const shown = notes.filter((note) => saved.includes(note.article_id));
  if (shown.length === 0) return null;
  return (
    <section>
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">পরে পড়ব</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {shown.map((note) => (
          <li key={note.article_id}>
            <Link
              href={`/articles/${note.topic_id}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 text-base font-semibold text-[var(--text-primary)]"
            >
              <Bookmark aria-hidden="true" className="h-4 w-4 text-[var(--color-primary)]" fill="currentColor" />
              {note.topic_name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
