'use client';

import Link from 'next/link';
import { BookOpen, FileText, Plus } from 'lucide-react';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { formatBanglaDate } from '@/lib/date';
import type { ImportStatus } from '@/types/database.types';
import { useListImportsInfiniteQuery } from '../api/importsApi';
import { Button, buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';

const STATUS: Record<ImportStatus, { label: string; className: string }> = {
  uploaded: {
    label: 'পড়া বাকি',
    className: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]',
  },
  processing: {
    label: 'পড়া হচ্ছে',
    className: 'bg-[var(--color-info-bg)] text-[var(--color-info)]',
  },
  review: {
    label: 'দেখা বাকি',
    className: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  },
  done: {
    label: 'শেষ',
    className: 'bg-[var(--color-success-bg)] text-[var(--color-success)]',
  },
  failed: {
    label: 'পড়া যায়নি',
    className: 'bg-[var(--color-error-bg)] text-[var(--color-error)]',
  },
};

export function ImportsListView() {
  const { data, error, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListImportsInfiniteQuery();
  const imports = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">
          ছবি থেকে নোট ও প্রশ্ন
        </h1>
        <Link href="/admin/imports/new" className={buttonClass('primary')}>
          <Plus aria-hidden="true" className="h-4 w-4" />
          নতুন ছবি দিন
        </Link>
      </div>

      <ErrorNote>{error ? errorText(error, 'তালিকা লোড করা যায়নি।') : null}</ErrorNote>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((key) => (
            <div key={key} className="h-20 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          ))}
        </div>
      ) : imports.length === 0 && !error ? (
        <p className={`${CARD} text-center text-[var(--text-secondary)]`}>
          এখনো কোনো ছবি দেওয়া হয়নি। বইয়ের পাতা বা প্রশ্নপত্রের ছবি দিয়ে শুরু করুন।
        </p>
      ) : (
        <ul className="space-y-3">
          {imports.map((imp) => {
            const Icon = imp.source_type === 'book_page' ? BookOpen : FileText;
            return (
              <li key={imp.id}>
                <Link
                  href={`/admin/imports/${imp.id}/review`}
                  className={`${CARD} flex items-center gap-3 hover:border-[var(--color-primary-border)]`}
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-[var(--text-primary)]">
                      {imp.title ?? 'নাম নেই'}
                    </span>
                    <span className="block text-sm text-[var(--text-secondary)]">
                      {imp.source_type === 'book_page' ? 'বইয়ের পাতা' : 'প্রশ্নপত্র'} ·{' '}
                      {toBanglaNumber(imp.total_pages)} পাতা · {formatBanglaDate(imp.created_at)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS[imp.status].className}`}
                  >
                    {STATUS[imp.status].label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {hasNextPage ? (
        <Button busy={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          আরও দেখান
        </Button>
      ) : null}
    </div>
  );
}
