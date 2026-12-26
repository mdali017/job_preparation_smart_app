'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { useGetMyProfileQuery } from '@/features/auth/api/authApi';
import { useGetPracticeTaxonomyQuery } from '@/features/practice/api/practiceApi';
import type { PracticeTopicNode } from '@/features/practice/types/practice.types';
import { buildPracticeTree } from '@/features/practice/utils/practiceTree';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import type { QuestionDifficulty, TestMode } from '@/types/database.types';
import { useCreateTestMutation, usePreviewTestQuery } from '../api/testsApi';
import {
  TEST_MODE_LABEL,
  type CreateTestPayload,
  type TestRequest,
  type TestSource,
} from '../types/tests.types';

const COUNTS = [10, 25, 50, 100, 200];
const MAX_COUNT = 200;
const SECONDS_PER_QUESTION = 36;

type Area = 'syllabus' | 'subjects' | 'topics';
const AREAS: Array<{ value: Area; label: string }> = [
  { value: 'syllabus', label: 'সিলেবাস অনুযায়ী' },
  { value: 'subjects', label: 'বিষয় বেছে' },
  { value: 'topics', label: 'টপিক বেছে' },
];
const SOURCES: Array<{ value: TestSource; label: string }> = [
  { value: 'all', label: 'সব প্রশ্ন' },
  { value: 'repeated', label: 'শুধু বারবার আসা' },
  { value: 'mistakes', label: 'শুধু আমার ভুল' },
  { value: 'unseen', label: 'শুধু নতুন (আগে দিইনি)' },
  { value: 'edition', label: 'একটি নির্দিষ্ট পরীক্ষার' },
];

const flatten = (topics: PracticeTopicNode[]): PracticeTopicNode[] =>
  topics.flatMap((t) => [t, ...flatten(t.children)]);
const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-primary-hover)]"
    >
      {children}
    </button>
  );
}

export function NewTestForm() {
  const router = useRouter();
  const { data: taxonomy, error: taxonomyError } = useGetPracticeTaxonomyQuery();
  const { data: meta } = useGetQuestionMetadataQuery();
  const { data: profile } = useGetMyProfileQuery();
  const [createTest, creation] = useCreateTestMutation();

  const [pickedExams, setPickedExams] = useState<string[] | null>(null);
  const [area, setArea] = useState<Area>('syllabus');
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [topicIds, setTopicIds] = useState<string[]>([]);
  const [count, setCount] = useState('25');
  const [source, setSource] = useState<TestSource>('all');
  const [editionId, setEditionId] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty | ''>('');
  const [mode, setMode] = useState<TestMode>('exam');
  const [timing, setTiming] = useState<'auto' | 'custom' | 'none'>('auto');
  const [minutes, setMinutes] = useState('30');
  const [negative, setNegative] = useState<0 | 0.25 | 0.5>(0);

  const exams = taxonomy?.exams ?? [];
  const ownExam = exams.find((exam) => exam.slug === profile?.target_exam) ?? exams[0];
  const examIds = pickedExams ?? (ownExam ? [ownExam.id] : []);
  const subjects = taxonomy ? buildPracticeTree(taxonomy, null) : [];
  const questionCount = Number(count);
  const bySyllabus = area === 'syllabus' && source !== 'edition';

  const request: TestRequest = {
    exam_ids: area === 'syllabus' && source !== 'edition' ? examIds : [],
    by_syllabus: bySyllabus,
    subject_ids: area === 'subjects' ? subjectIds : [],
    topic_ids: area === 'topics' ? topicIds : [],
    question_count: questionCount,
    source,
    edition_id: source === 'edition' ? editionId || null : null,
    difficulty: difficulty || null,
  };
  const missing = !(questionCount >= 1 && questionCount <= MAX_COUNT)
    ? 'প্রশ্নের সংখ্যা ১ থেকে ২০০-এর মধ্যে দিন।'
    : bySyllabus && examIds.length === 0
      ? 'একটি পরীক্ষা বেছে নিন।'
      : area === 'subjects' && subjectIds.length === 0
        ? 'একটি বিষয় বেছে নিন।'
        : area === 'topics' && topicIds.length === 0
          ? 'একটি টপিক বেছে নিন।'
          : source === 'edition' && !editionId
            ? 'কোন পরীক্ষার প্রশ্ন চান, বেছে নিন।'
            : null;

  // Asks the server a moment after the last change.
  const key = missing ? null : JSON.stringify(request);
  const settled = useDebouncedValue(key, 400);
  const { currentData: preview, error: previewError } = usePreviewTestQuery(
    settled ? (JSON.parse(settled) as TestRequest) : skipToken
  );
  const current = key === settled ? preview : undefined;
  const short = current && current.will_have < questionCount;

  async function start(acceptFewer: boolean) {
    const payload: CreateTestPayload = {
      request,
      mode,
      duration: timing === 'none' ? null : timing === 'auto' ? 'auto' : Number(minutes),
      negative_marking: negative,
      accept_fewer: acceptFewer,
    };
    const { data } = await createTest(payload);
    if (data) router.push(`/tests/${data.id}/run`);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (current && !short) void start(false);
  }

  const busy = creation.isLoading || creation.isSuccess;
  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        নতুন টেস্ট
      </h1>
      <ErrorNote>{taxonomyError ? errorText(taxonomyError) : null}</ErrorNote>

      <fieldset className={`${CARD} space-y-4`}>
        <legend className="sr-only">কোন প্রশ্ন</legend>
        <label className="block">
          <span className={LABEL}>কোন প্রশ্ন থেকে</span>
          <select
            value={source}
            onChange={(event) => setSource(event.target.value as TestSource)}
            className={FIELD}
          >
            {SOURCES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {source === 'edition' ? (
          <label className="block">
            <span className={LABEL}>কোন পরীক্ষা</span>
            <select
              value={editionId}
              onChange={(event) => setEditionId(event.target.value)}
              className={FIELD}
            >
              <option value="">বেছে নিন</option>
              {meta?.editions.map((edition) => (
                <option key={edition.id} value={edition.id}>
                  {edition.name_bn}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div role="group" aria-label="কী কী বিষয়" className="flex flex-wrap gap-2">
          {AREAS.map((item) => (
            <Chip key={item.value} pressed={area === item.value} onClick={() => setArea(item.value)}>
              {item.value === 'syllabus' && source === 'edition' ? 'সব বিষয়' : item.label}
            </Chip>
          ))}
        </div>
        {bySyllabus ? (
          <div role="group" aria-label="পরীক্ষা" className="grid gap-1 sm:grid-cols-2">
            {exams.map((exam) => (
              <label
                key={exam.id}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[var(--text-primary)]"
              >
                <input
                  type="checkbox"
                  checked={examIds.includes(exam.id)}
                  onChange={() => setPickedExams(toggle(examIds, exam.id))}
                  className="h-5 w-5 accent-[var(--color-primary)]"
                />
                {exam.name_bn}
              </label>
            ))}
          </div>
        ) : null}
        {area === 'syllabus' ? null : (
          <div className="max-h-80 overflow-y-auto">
            {subjects.map((subject) => (
              <div key={subject.id} className="mb-2">
                {area === 'topics' ? (
                  <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
                    {subject.name_bn}
                  </h2>
                ) : null}
                {(area === 'subjects' ? [subject] : flatten(subject.topics)).map((node) => {
                  const [chosen, setChosen] =
                    area === 'subjects' ? [subjectIds, setSubjectIds] : [topicIds, setTopicIds];
                  return (
                    <label
                      key={node.id}
                      className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[var(--text-primary)]"
                    >
                      <input
                        type="checkbox"
                        checked={chosen.includes(node.id)}
                        onChange={() => setChosen(toggle(chosen, node.id))}
                        className="h-5 w-5 accent-[var(--color-primary)]"
                      />
                      <span className="flex-1">{node.name_bn}</span>
                      <span className="pr-2 text-sm tabular-nums text-[var(--text-secondary)]">
                        {toBanglaNumber(node.count)}টি
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        <label className="block">
          <span className={LABEL}>কতটা কঠিন</span>
          <select
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value as QuestionDifficulty | '')}
            className={FIELD}
          >
            <option value="">সব মিলিয়ে</option>
            <option value="easy">সহজ</option>
            <option value="medium">মাঝারি</option>
            <option value="hard">কঠিন</option>
          </select>
        </label>
      </fieldset>

      <fieldset className={`${CARD} space-y-4`}>
        <legend className="sr-only">টেস্টের নিয়ম</legend>
        <div>
          <span id="count-label" className={LABEL}>
            কয়টি প্রশ্ন (সর্বোচ্চ ২০০)
          </span>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((value) => (
              <Chip key={value} pressed={count === String(value)} onClick={() => setCount(String(value))}>
                {toBanglaNumber(value)}
              </Chip>
            ))}
            <input
              type="number"
              min={1}
              max={MAX_COUNT}
              aria-labelledby="count-label"
              value={count}
              onChange={(event) => setCount(event.target.value)}
              className={`${FIELD} !w-24`}
            />
          </div>
        </div>

        <div role="group" aria-label="ধরন" className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ['exam', 'উত্তর দেখাবে জমা দেওয়ার পর'],
              ['practice', 'প্রতিটি উত্তরের পরেই ফল দেখাবে'],
            ] as const
          ).map(([value, hint]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value);
                setTiming(value === 'exam' ? 'auto' : 'none');
              }}
              className="rounded-lg border border-[var(--border-default)] p-3 text-left aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)]"
            >
              <span className="block text-base font-semibold text-[var(--text-primary)]">
                {TEST_MODE_LABEL[value]}
              </span>
              <span className="text-sm text-[var(--text-secondary)]">{hint}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label>
            <span className={LABEL}>সময়</span>
            <select
              value={timing}
              onChange={(event) => setTiming(event.target.value as typeof timing)}
              className={FIELD}
            >
              <option value="auto">
                {toBanglaNumber(Math.max(1, Math.round((questionCount * SECONDS_PER_QUESTION) / 60)))} মিনিট
              </option>
              <option value="custom">নিজে ঠিক করব</option>
              <option value="none">সময় ছাড়া</option>
            </select>
          </label>
          {timing === 'custom' ? (
            <label>
              <span className={LABEL}>কত মিনিট</span>
              <input
                type="number"
                required
                min={1}
                max={360}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className={FIELD}
              />
            </label>
          ) : null}
          <label>
            <span className={LABEL}>ভুল উত্তরে কাটা যাবে</span>
            <select
              value={negative}
              onChange={(event) => setNegative(Number(event.target.value) as 0 | 0.25 | 0.5)}
              className={FIELD}
            >
              <option value={0}>কাটা যাবে না</option>
              <option value={0.25}>০.২৫</option>
              <option value={0.5}>০.৫০</option>
            </select>
          </label>
        </div>
      </fieldset>

      <p role="status" className="min-h-[1.7rem] text-base text-[var(--text-secondary)]">
        {missing ??
          (current
            ? `মিলেছে ${toBanglaNumber(current.matching)}টি প্রশ্ন`
            : previewError
              ? ''
              : 'প্রশ্ন গোনা হচ্ছে…')}
      </p>
      <ErrorNote>
        {creation.error ? errorText(creation.error) : previewError ? errorText(previewError) : null}
      </ErrorNote>

      {short ? (
        <section className="space-y-3 rounded-xl bg-[var(--color-warning-bg)] p-4 text-[var(--color-warning)]">
          <p className="text-base font-semibold">
            {current.will_have === 0
              ? 'এই বাছাইয়ে কোনো প্রশ্ন নেই।'
              : `${toBanglaNumber(questionCount)}টি চেয়েছেন, দেওয়া যাবে ${toBanglaNumber(current.will_have)}টি।`}
          </p>
          {current.shares.some((s) => s.available < s.wanted) ? (
            <ul className="space-y-1 text-sm">
              {current.shares
                .filter((s) => s.available < s.wanted)
                .map((s) => (
                  <li key={s.subject_id} className="flex justify-between gap-3">
                    {s.name_bn}
                    <span className="shrink-0 tabular-nums">
                      লাগবে {toBanglaNumber(s.wanted)}, আছে {toBanglaNumber(s.available)}
                    </span>
                  </li>
                ))}
            </ul>
          ) : null}
          {current.will_have > 0 ? (
            <Button look="primary" busy={busy} onClick={() => void start(true)}>
              {toBanglaNumber(current.will_have)}টি নিয়েই শুরু করুন
            </Button>
          ) : null}
        </section>
      ) : (
        <Button type="submit" look="primary" busy={busy} disabled={!current}>
          টেস্ট শুরু করুন
        </Button>
      )}
    </form>
  );
}
