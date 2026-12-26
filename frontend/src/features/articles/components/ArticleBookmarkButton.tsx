'use client';

import { Bookmark } from 'lucide-react';
import { useGetArticleBookmarksQuery, useSetArticleBookmarkMutation } from '../api/articleBookmarksApi';

export function ArticleBookmarkButton({ articleId }: { articleId: string }) {
  const { data: saved } = useGetArticleBookmarksQuery();
  const [setBookmark] = useSetArticleBookmarkMutation();
  const isSaved = saved?.includes(articleId) ?? false;
  return (
    <button
      type="button"
      aria-pressed={isSaved}
      disabled={!saved}
      onClick={() => void setBookmark({ articleId, saved: !isSaved })}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)]"
    >
      <Bookmark
        aria-hidden="true"
        className="h-4 w-4 text-[var(--color-primary)]"
        fill={isSaved ? 'currentColor' : 'none'}
      />
      {isSaved ? 'রাখা আছে' : 'পরে পড়ব'}
    </button>
  );
}
