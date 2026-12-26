'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { RepeatBadge } from '@/components/question/RepeatBadge';
import { indentedTopicName } from '@/features/taxonomy/utils/taxonomyRules';
import {
  useGetExamHistoryQuery,
  useGetQuestionMetadataQuery,
  useGetQuestionsPageQuery,
} from '../api/questionsApi';
import type {
  QuestionCursor,
  QuestionLanguage,
  QuestionStatus,
} from '../types/questions.types';
import { StatusBadge, VerifiedBadge } from './StatusBadge';

export function QuestionsListView() {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [examId, setExamId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [status, setStatus] = useState<QuestionStatus | ''>('');
  const [language, setLanguage] = useState<QuestionLanguage | ''>('');
  const [answerVerified, setAnswerVerified] = useState<'' | 'true' | 'false'>('');
  const [cursorHistory, setCursorHistory] = useState<Array<QuestionCursor | null>>([null]);

  const currentCursor = cursorHistory[cursorHistory.length - 1] ?? null;

  const { data: meta } = useGetQuestionMetadataQuery();
  const { data, isLoading, isFetching, isError, error, refetch } = useGetQuestionsPageQuery({
    search: searchQuery,
    examId,
    subjectId,
    topicId,
    status,
    language,
    answerVerified,
    cursor: currentCursor,
  });

  const shownIds = data?.items.map((item) => item.id) ?? [];
  const { data: examHistory } = useGetExamHistoryQuery(shownIds, { skip: shownIds.length === 0 });

  const subjectMap = useMemo(
    () => new Map((meta?.subjects ?? []).map((s) => [s.id, s.name_bn])),
    [meta?.subjects]
  );
  const topicMap = useMemo(
    () => new Map((meta?.topics ?? []).map((t) => [t.id, t.name_bn])),
    [meta?.topics]
  );

  const filteredTopics = useMemo(() => {
    if (!meta?.topics) return [];
    return subjectId ? meta.topics.filter((t) => t.subject_id === subjectId) : meta.topics;
  }, [meta?.topics, subjectId]);

  function resetPagination() {
    setCursorHistory([null]);
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSearchQuery(searchInput.trim());
    resetPagination();
  }

  function handleResetFilters() {
    setSearchInput('');
    setSearchQuery('');
    setExamId('');
    setSubjectId('');
    setTopicId('');
    setStatus('');
    setLanguage('');
    setAnswerVerified('');
    resetPagination();
  }

  function handleNextPage() {
    if (!data?.nextCursor) return;
    setCursorHistory((prev) => [...prev, data.nextCursor]);
  }

  function handlePrevPage() {
    if (cursorHistory.length <= 1) return;
    setCursorHistory((prev) => prev.slice(0, -1));
  }

  const pageNumber = cursorHistory.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--color-primary-hover)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>অ্যাডমিন প্যানেলে ফিরুন</span>
          </Link>
          <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
            প্রশ্ন ব্যাংক পরিচালনা
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            প্রশ্ন অনুসন্ধান, ফিল্টার, যাচাই এবং নতুন প্রশ্ন যোগ করুন।
          </p>
        </div>

        <Link
          href="/admin/questions/new"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন প্রশ্ন তৈরি করুন</span>
        </Link>
      </div>

      {/* Search & Filter Panel */}
      <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="বাংলা বা ইংরেজি প্রশ্ন খুঁজুন..."
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] pr-3.5 pl-10 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
          >
            খুঁজুন
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>রিসেট</span>
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            aria-label="পরীক্ষা ফিল্টার"
            value={examId}
            onChange={(e) => {
              setExamId(e.target.value);
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব পরীক্ষা</option>
            {(meta?.exams ?? []).map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name_bn}
              </option>
            ))}
          </select>

          <select
            aria-label="বিষয় ফিল্টার"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId('');
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব বিষয়</option>
            {(meta?.subjects ?? []).map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name_bn}
              </option>
            ))}
          </select>

          <select
            aria-label="টপিক ফিল্টার"
            value={topicId}
            onChange={(e) => {
              setTopicId(e.target.value);
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব টপিক</option>
            {filteredTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {indentedTopicName(topic)}
              </option>
            ))}
          </select>

          <select
            aria-label="স্ট্যাটাস ফিল্টার"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as QuestionStatus | '');
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব স্ট্যাটাস</option>
            <option value="draft">খসড়া (Draft)</option>
            <option value="in_review">রিভিউতে (In Review)</option>
            <option value="published">প্রকাশিত (Published)</option>
            <option value="reported">রিপোর্টকৃত (Reported)</option>
            <option value="archived">আর্কাইভড (Archived)</option>
          </select>

          <select
            aria-label="ভাষা ফিল্টার"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value as QuestionLanguage | '');
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব ভাষা</option>
            <option value="bn">বাংলা (bn)</option>
            <option value="en">ইংরেজি (en)</option>
            <option value="mixed">মিশ্র (mixed)</option>
          </select>

          <select
            aria-label="যাচাই অবস্থা ফিল্টার"
            value={answerVerified}
            onChange={(e) => {
              setAnswerVerified(e.target.value as '' | 'true' | 'false');
              resetPagination();
            }}
            className="min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
          >
            <option value="">সব উত্তর অবস্থা</option>
            <option value="true">যাচাইকৃত উত্তর</option>
            <option value="false">অযাচাইকৃত উত্তর</option>
          </select>
        </div>
      </section>

      {/* Results Section */}
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-20 w-full animate-pulse rounded-xl border border-[var(--border-default)] bg-[var(--bg-muted)]"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-300 bg-[var(--color-error-bg)] p-5 text-sm text-[var(--color-error)]">
          <p className="font-semibold">প্রশ্ন লোড করতে সমস্যা হয়েছে।</p>
          <p className="mt-1">
            {typeof error === 'object' && error && 'data' in error
              ? String((error as { data: unknown }).data)
              : 'আবার চেষ্টা করুন।'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
          >
            পুনরায় চেষ্টা করুন
          </button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            কোনো প্রশ্ন পাওয়া যায়নি
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            অনুসন্ধান বা ফিল্টার পরিবর্তন করুন অথবা নতুন প্রশ্ন তৈরি করুন।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-secondary)]">
            <span className="tabular-nums">
              মোট {data.totalCount}টি প্রশ্ন • পাতা {pageNumber} (প্রতি পাতায় সর্বোচ্চ ২৫টি)
            </span>
            {isFetching ? <span className="text-xs text-[var(--color-primary)]">হালনাগাদ হচ্ছে...</span> : null}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xs md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">প্রশ্ন</th>
                  <th className="px-4 py-3 font-semibold">বিষয় ও টপিক</th>
                  <th className="px-4 py-3 font-semibold">স্ট্যাটাস</th>
                  <th className="px-4 py-3 font-semibold">উত্তর যাচাই</th>
                  <th className="px-4 py-3 text-right font-semibold">সম্পাদনা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-muted)]/40">
                    <td className="max-w-md px-4 py-3.5">
                      <Link
                        href={`/admin/questions/${item.id}`}
                        className="line-clamp-2 text-[15px] font-medium leading-[1.6] text-[var(--text-primary)] hover:text-[var(--color-primary-hover)]"
                      >
                        {item.question_text}
                      </Link>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="uppercase">{item.language}</span>
                        <span>•</span>
                        <span className="capitalize">{item.difficulty}</span>
                      </div>
                      <RepeatBadge exams={examHistory?.[item.id] ?? []} />
                    </td>
                    <td className="px-4 py-3.5 text-sm text-[var(--text-secondary)]">
                      <div className="font-medium text-[var(--text-primary)]">
                        {item.subject_id ? subjectMap.get(item.subject_id) ?? '—' : '—'}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {item.topic_id ? topicMap.get(item.topic_id) ?? '—' : 'টপিক নেই'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <VerifiedBadge verified={item.answer_verified} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/admin/questions/${item.id}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                      >
                        <Pencil className="h-4 w-4" />
                        <span>এডিট</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status} />
                  <VerifiedBadge verified={item.answer_verified} />
                </div>
                <p className="mt-2.5 text-[15px] font-medium leading-[1.7] text-[var(--text-primary)]">
                  {item.question_text}
                </p>
                <div className="mt-2 text-xs text-[var(--text-secondary)]">
                  {item.subject_id ? subjectMap.get(item.subject_id) ?? '—' : '—'} •{' '}
                  {item.topic_id ? topicMap.get(item.topic_id) ?? '—' : 'টপিক নেই'}
                </div>
                <RepeatBadge exams={examHistory?.[item.id] ?? []} />
                <div className="mt-3">
                  <Link
                    href={`/admin/questions/${item.id}`}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-4 text-sm font-semibold text-[var(--text-primary)]"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>সম্পাদনা করুন</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Keyset Pagination Controls */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={cursorHistory.length <= 1 || isFetching}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>পূর্ববর্তী</span>
            </button>

            <span className="text-sm font-medium tabular-nums text-[var(--text-secondary)]">
              পাতা {pageNumber}
            </span>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={!data.nextCursor || isFetching}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
            >
              <span>পরবর্তী</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
