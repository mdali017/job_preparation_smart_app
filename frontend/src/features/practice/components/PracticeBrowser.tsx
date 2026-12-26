'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CircleCheck } from 'lucide-react';
import { CARD, ErrorNote } from '@/components/ui/formControls';
import { useGetMyProfileQuery } from '@/features/auth/api/authApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetPracticeTaxonomyQuery, useGetTopicCoverageQuery } from '../api/practiceApi';
import type { PracticeTopicNode } from '../types/practice.types';
import { buildPracticeTree } from '../utils/practiceTree';

function Coverage({ count, done }: { count: number; done: number }) {
  return (
    <span className="flex items-center gap-1 text-sm font-normal tabular-nums text-[var(--text-secondary)]">
      {done >= count ? (
        <>
          <CircleCheck aria-hidden="true" className="h-4 w-4 text-[var(--color-success)]" />
          {toBanglaNumber(count)}টিই দিয়েছেন
        </>
      ) : done > 0 ? (
        `${toBanglaNumber(count)}টির মধ্যে ${toBanglaNumber(done)}টি দিয়েছেন`
      ) : (
        `${toBanglaNumber(count)}টি প্রশ্ন`
      )}
    </span>
  );
}

function TopicLinks({ topics, depth = 0 }: { topics: PracticeTopicNode[]; depth?: number }) {
  return (
    <ul className={depth > 0 ? 'ml-4 border-l border-[var(--border-default)]' : ''}>
      {topics.map((topic) => (
        <li key={topic.id}>
          <Link
            href={`/practice/${topic.id}`}
            className="flex min-h-[48px] items-center gap-2 rounded-lg px-3 py-1.5 text-base text-[var(--text-primary)] hover:bg-[var(--color-primary-soft)]"
          >
            <span className="flex-1">
              {topic.name_bn}
              <Coverage count={topic.count} done={topic.done} />
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>
          {topic.children.length > 0 ? <TopicLinks topics={topic.children} depth={depth + 1} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function PracticeBrowser({ openSubjectId }: { openSubjectId?: string }) {
  const { data: taxonomy, error } = useGetPracticeTaxonomyQuery();
  const { data: answered } = useGetTopicCoverageQuery();
  const { data: profile, isLoading: profileLoading } = useGetMyProfileQuery();
  const [picked, setPicked] = useState<string | null>(null);

  if (error) return <ErrorNote>{errorText(error, 'বিষয়গুলো লোড করা যায়নি।')}</ErrorNote>;
  if (!taxonomy || profileLoading) {
    return (
      <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="h-20 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        ))}
      </div>
    );
  }

  const examSlug = picked ?? profile?.target_exam ?? '';
  const subjects = buildPracticeTree(taxonomy, examSlug || null, answered);

  return (
    <div className="space-y-5">
      <div role="group" aria-label="পরীক্ষা" className="flex gap-2 overflow-x-auto pb-1">
        {[{ id: '', slug: '', name_bn: 'সব বিষয়' }, ...taxonomy.exams].map((exam) => (
          <button
            key={exam.slug}
            type="button"
            aria-pressed={examSlug === exam.slug}
            onClick={() => setPicked(exam.slug)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary)] aria-pressed:text-white"
          >
            {exam.name_bn}
          </button>
        ))}
      </div>

      {subjects.length === 0 ? (
        <p className={`${CARD} text-base text-[var(--text-secondary)]`}>
          এই পরীক্ষার জন্য এখনো কোনো প্রশ্ন প্রকাশ হয়নি। &quot;সব বিষয়&quot; বেছে দেখুন।
        </p>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {subjects.map((subject) => (
            <details
              key={subject.id}
              open={subject.id === openSubjectId || subjects.length === 1}
              className={`${CARD} group`}
            >
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2">
                <div className="flex-1">
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                    {subject.name_bn}
                  </h2>
                  <Coverage count={subject.count} done={subject.done} />
                </div>
                <ChevronRight
                  aria-hidden="true"
                  className="h-5 w-5 text-[var(--text-muted)] group-open:rotate-90"
                />
              </summary>
              <div className="mt-2">
                <TopicLinks topics={subject.topics} />
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
