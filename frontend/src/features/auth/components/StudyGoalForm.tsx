'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonClass, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { useGetPracticeTaxonomyQuery } from '@/features/practice/api/practiceApi';
import { useAppDispatch } from '@/store/hooks';
import { baseApi } from '@/store/baseApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { useGetMyProfileQuery, useUpdateMyProfileMutation } from '../api/authApi';
import type { Profile } from '../types/auth.types';

const DAILY_GOALS = [5, 10, 20, 30] as const;

function GoalFields({ profile, firstTime }: { profile: Profile; firstTime: boolean }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: taxonomy } = useGetPracticeTaxonomyQuery();
  const [update, { isLoading, isSuccess, error, reset }] = useUpdateMyProfileMutation();
  const [targetExam, setTargetExam] = useState(profile.target_exam ?? '');
  const [examDate, setExamDate] = useState(profile.exam_date ?? '');
  const [dailyGoal, setDailyGoal] = useState(profile.daily_goal);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await update({
      target_exam: targetExam || null,
      exam_date: examDate || null,
      daily_goal: dailyGoal,
    });
    if (result.error) return;
    dispatch(baseApi.util.invalidateTags(['DailyTask']));
    if (firstTime) router.push('/dashboard');
  }

  return (
    <form onSubmit={handleSubmit} onChange={() => reset()} className={`${CARD} space-y-5`}>
      <fieldset>
        <legend className={LABEL}>কোন পরীক্ষার প্রস্তুতি নিচ্ছেন?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(taxonomy?.exams ?? []).map((exam) => (
            <label
              key={exam.slug}
              className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-default)] px-3 text-base text-[var(--text-primary)] has-checked:border-[var(--color-primary)] has-checked:bg-[var(--color-primary-soft)]"
            >
              <input
                type="radio"
                name="target_exam"
                checked={targetExam === exam.slug}
                onChange={() => setTargetExam(exam.slug)}
                className="h-5 w-5 accent-[var(--color-primary)]"
              />
              {exam.name_bn}
            </label>
          ))}
          {taxonomy ? null : <div className="h-12 animate-pulse rounded-lg bg-[var(--bg-muted)]" />}
        </div>
      </fieldset>

      <label className="block">
        <span className={LABEL}>পরীক্ষার তারিখ (জানা থাকলে)</span>
        <input
          type="date"
          value={examDate}
          onChange={(event) => setExamDate(event.target.value)}
          className={FIELD}
        />
      </label>

      <fieldset>
        <legend className={LABEL}>দিনে কয়টি প্রশ্ন করবেন?</legend>
        <div className="grid grid-cols-4 gap-2">
          {DAILY_GOALS.map((goal) => (
            <label
              key={goal}
              className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-lg border border-[var(--border-default)] text-base font-semibold tabular-nums text-[var(--text-primary)] focus-within:outline-2 has-checked:border-[var(--color-primary)] has-checked:bg-[var(--color-primary-soft)]"
            >
              <input
                type="radio"
                name="daily_goal"
                checked={dailyGoal === goal}
                onChange={() => setDailyGoal(goal)}
                className="sr-only"
              />
              {toBanglaNumber(goal)}টি
            </label>
          ))}
        </div>
        {firstTime ? null : (
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            নতুন সংখ্যাটি পরের দিনের টাস্ক থেকে কাজ করবে।
          </p>
        )}
      </fieldset>

      <ErrorNote>{error ? errorText(error, 'সংরক্ষণ করা যায়নি।') : null}</ErrorNote>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" look="primary" busy={isLoading}>
          {firstTime ? 'শুরু করুন' : 'সংরক্ষণ করুন'}
        </Button>
        {firstTime ? (
          <Link href="/dashboard" className={buttonClass('secondary')}>
            পরে ঠিক করব
          </Link>
        ) : null}
        {isSuccess && !firstTime ? (
          <p role="status" className="text-sm font-medium text-[var(--color-success)]">
            সংরক্ষণ হয়েছে।
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** Exam, date and daily goal: asked once after sign-up, changed later in the settings. */
export function StudyGoalForm({ firstTime = false }: { firstTime?: boolean }) {
  const { data: profile, error } = useGetMyProfileQuery();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
          {firstTime ? 'আপনার লক্ষ্য ঠিক করুন' : 'সেটিংস'}
        </h1>
        {firstTime ? (
          <p className="mt-1 text-base text-[var(--text-secondary)]">
            এই অনুযায়ী প্রতিদিনের প্রশ্ন আসবে। পরে সেটিংস থেকে বদলাতে পারবেন।
          </p>
        ) : null}
      </header>
      {error ? <ErrorNote>{errorText(error, 'প্রোফাইল লোড করা যায়নি।')}</ErrorNote> : null}
      {profile ? (
        <GoalFields profile={profile} firstTime={firstTime} />
      ) : error ? null : (
        <div aria-busy="true" className="h-96 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      )}
    </div>
  );
}
