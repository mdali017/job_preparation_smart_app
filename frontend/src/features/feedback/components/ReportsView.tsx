'use client';

import Link from 'next/link';
import { PlainQuestion } from '@/components/question/PlainQuestion';
import { Button, buttonClass, CARD, ErrorNote } from '@/components/ui/formControls';
import { REPORT_REASONS } from '@/features/practice/types/practice.types';
import { errorText } from '@/lib/backendQuery';
import { formatBanglaTime } from '@/lib/date';
import { useCloseReportMutation, useListReportsInfiniteQuery } from '../api/feedbackApi';
import type { ReportItem } from '../types/feedback.types';

function ReportCard({ report }: { report: ReportItem }) {
  const [close, { isLoading, isSuccess, error }] = useCloseReportMutation();
  const locked = isLoading || isSuccess;
  return (
    <li className={`${CARD} space-y-3`}>
      <p className="text-base font-semibold text-[var(--color-error)]">
        {REPORT_REASONS[report.reason as keyof typeof REPORT_REASONS] ?? report.reason}
        <span className="ml-2 text-sm font-normal text-[var(--text-secondary)]">
          {formatBanglaTime(report.created_at)}
        </span>
      </p>
      {report.note ? (
        <p className="whitespace-pre-line text-base text-[var(--text-primary)]">{report.note}</p>
      ) : null}
      {report.question ? <PlainQuestion title="প্রশ্ন" question={report.question} /> : null}
      <div className="flex flex-wrap gap-2">
        <Link href={`/admin/questions/${report.question_id}`} className={buttonClass('primary')}>
          প্রশ্নটি ঠিক করুন
        </Link>
        <Button disabled={locked} onClick={() => void close({ id: report.id, status: 'resolved' })}>
          সমাধান হয়েছে
        </Button>
        <Button disabled={locked} onClick={() => void close({ id: report.id, status: 'dismissed' })}>
          ভুল নেই
        </Button>
      </div>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
    </li>
  );
}

export function ReportsView() {
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListReportsInfiniteQuery();
  const reports = data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">ভুলের রিপোর্ট</h1>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      {!data && !error ? (
        <div aria-busy="true" className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      ) : null}
      {data && reports.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>দেখার মতো কোনো রিপোর্ট বাকি নেই।</p>
      ) : null}
      <ul className="space-y-4">
        {reports.map((report) => (
          <ReportCard key={report.id} report={report} />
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
