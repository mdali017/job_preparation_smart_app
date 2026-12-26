'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { useGetPracticeTaxonomyQuery } from '@/features/practice/api/practiceApi';
import type { PracticeTopicNode } from '@/features/practice/types/practice.types';
import { buildPracticeTree } from '@/features/practice/utils/practiceTree';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import type { StudyPlanType } from '@/types/database.types';
import {
  useCheckPlanMutation,
  useCreatePlanMutation,
  useGetWeakTopicsQuery,
} from '../api/focusPlansApi';
import type { PlanRequest } from '../types/focusPlans.types';

const TYPES: Array<{ value: StudyPlanType; label: string }> = [
  { value: 'one_subject', label: 'একটি বিষয়' },
  { value: 'multi_subject', label: 'কয়েকটি বিষয়' },
  { value: 'topics', label: 'নির্দিষ্ট টপিক' },
  { value: 'weak_topics', label: 'আমার দুর্বল টপিক' },
  { value: 'repeated_only', label: 'শুধু বারবার আসা প্রশ্ন' },
];

const flatten = (topics: PracticeTopicNode[], depth = 0): Array<PracticeTopicNode & { depth: number }> =>
  topics.flatMap((t) => [{ ...t, depth }, ...flatten(t.children, depth + 1)]);

interface ChoiceProps {
  type: 'radio' | 'checkbox';
  label: string;
  count: number;
  checked: boolean;
  indent?: number;
  onChange: () => void;
}

function Choice({ type, label, count, checked, indent = 0, onChange }: ChoiceProps) {
  return (
    <label
      style={{ paddingLeft: `${0.75 + indent * 1.25}rem` }}
      className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg pr-3 text-base text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
    >
      <input
        type={type}
        name="plan-choice"
        checked={checked}
        onChange={onChange}
        className="h-5 w-5 accent-[var(--color-primary)]"
      />
      <span className="flex-1">{label}</span>
      <span className="text-sm tabular-nums text-[var(--text-secondary)]">
        {toBanglaNumber(count)}টি
      </span>
    </label>
  );
}

function WeakTopics() {
  const { data, error } = useGetWeakTopicsQuery();
  if (error) return <ErrorNote>{errorText(error)}</ErrorNote>;
  if (!data) return <div className="h-11 animate-pulse rounded-lg bg-[var(--bg-muted)]" />;
  if (data.length === 0) {
    return (
      <p className="text-base text-[var(--text-secondary)]">
        এখনো কোনো দুর্বল টপিক পাওয়া যায়নি। একটি টপিকে অন্তত ৫টি উত্তর দিলে, আর অর্ধেকের কম সঠিক
        হলে সেটি এখানে আসবে।
      </p>
    );
  }
  return (
    <ul className="space-y-1 text-base text-[var(--text-primary)]">
      {data.map((topic) => (
        <li key={topic.topic_id} className="flex justify-between gap-3">
          {topic.name_bn}
          <span className="tabular-nums text-[var(--color-error)]">
            {toBanglaNumber(topic.accuracy)}% সঠিক
          </span>
        </li>
      ))}
    </ul>
  );
}

interface NewPlanFormProps {
  /** Chosen beforehand, e.g. by "10-day plan" next to a weak topic. */
  topicId?: string;
  days?: string;
}

export function NewPlanForm({ topicId, days: givenDays = '10' }: NewPlanFormProps) {
  const router = useRouter();
  const { data: taxonomy, error: taxonomyError } = useGetPracticeTaxonomyQuery();
  const [checkPlan, check] = useCheckPlanMutation();
  const [createPlan, create] = useCreatePlanMutation();

  const [type, setType] = useState<StudyPlanType>(topicId ? 'topics' : 'one_subject');
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [topicIds, setTopicIds] = useState<string[]>(topicId ? [topicId] : []);
  const [days, setDays] = useState(givenDays);
  const [perDay, setPerDay] = useState('10');

  const subjects = taxonomy ? buildPracticeTree(taxonomy, null) : [];
  const byTopic = type === 'topics';
  const bySubject = type === 'one_subject' || type === 'multi_subject';
  const request: PlanRequest = {
    plan_type: type,
    subject_ids: bySubject ? subjectIds : [],
    topic_ids: byTopic ? topicIds : [],
    total_days: Number(days),
    questions_per_day: Number(perDay),
  };
  const shortage = check.data && !check.data.enough ? check.data : null;
  const busy = check.isLoading || create.isLoading;

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  /** Any change makes the last check outdated. */
  function change(update: () => void) {
    update();
    check.reset();
    create.reset();
  }

  async function start(plan: PlanRequest, allowRepeats: boolean) {
    const result = await createPlan({ ...plan, allow_repeats: allowRepeats });
    if (result.data) router.push(`/plans/${result.data.id}`);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    create.reset();
    const result = await checkPlan(request);
    if (result.data?.enough) await start(request, false);
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        নতুন ফোকাস প্ল্যান
      </h1>
      <fieldset className={CARD}>
        <legend className="sr-only">কী পড়বেন</legend>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={type === item.value}
              onClick={() =>
                change(() => {
                  setType(item.value);
                  setSubjectIds((prev) => (item.value === 'one_subject' ? prev.slice(0, 1) : prev));
                })
              }
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-default)] px-4 text-sm font-semibold text-[var(--text-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-primary-hover)]"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <ErrorNote>{taxonomyError ? errorText(taxonomyError) : null}</ErrorNote>
          {bySubject
            ? subjects.map((subject) => (
                <Choice
                  key={subject.id}
                  type={type === 'one_subject' ? 'radio' : 'checkbox'}
                  label={subject.name_bn}
                  count={subject.count}
                  checked={subjectIds.includes(subject.id)}
                  onChange={() =>
                    change(() =>
                      setSubjectIds((prev) =>
                        type === 'one_subject' ? [subject.id] : toggle(prev, subject.id)
                      )
                    )
                  }
                />
              ))
            : null}
          {byTopic
            ? subjects.map((subject) => (
                <div key={subject.id} className="mb-3">
                  <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
                    {subject.name_bn}
                  </h2>
                  {flatten(subject.topics).map((topic) => (
                    <Choice
                      key={topic.id}
                      type="checkbox"
                      label={topic.name_bn}
                      count={topic.count}
                      indent={topic.depth}
                      checked={topicIds.includes(topic.id)}
                      onChange={() => change(() => setTopicIds((prev) => toggle(prev, topic.id)))}
                    />
                  ))}
                </div>
              ))
            : null}
          {type === 'weak_topics' ? <WeakTopics /> : null}
          {type === 'repeated_only' ? (
            <p className="text-base text-[var(--text-secondary)]">
              দুই বা তার বেশি পরীক্ষায় আসা প্রশ্ন, সব বিষয় থেকে।
            </p>
          ) : null}
          {taxonomy && subjects.length === 0 ? (
            <p className="text-base text-[var(--text-secondary)]">এখনো কোনো প্রশ্ন প্রকাশ হয়নি।</p>
          ) : null}
        </div>
      </fieldset>

      <div className={`${CARD} grid grid-cols-2 gap-4`}>
        <label>
          <span className={LABEL}>কত দিন (৩–৬০)</span>
          <input
            type="number"
            required
            min={3}
            max={60}
            value={days}
            onChange={(event) => change(() => setDays(event.target.value))}
            className={FIELD}
          />
        </label>
        <label>
          <span className={LABEL}>দিনে কয়টি প্রশ্ন (৫–৩০)</span>
          <input
            type="number"
            required
            min={5}
            max={30}
            value={perDay}
            onChange={(event) => change(() => setPerDay(event.target.value))}
            className={FIELD}
          />
        </label>
      </div>

      <ErrorNote>
        {check.error ? errorText(check.error) : create.error ? errorText(create.error) : null}
      </ErrorNote>

      {shortage ? (
        <section
          role="status"
          className="space-y-3 rounded-xl bg-[var(--color-warning-bg)] p-4 text-[var(--color-warning)]"
        >
          <p className="text-base font-semibold">
            {shortage.total === 0
              ? 'এই বাছাইয়ে এখনো কোনো প্রশ্ন নেই।'
              : `লাগবে ${toBanglaNumber(shortage.needed)}টি প্রশ্ন, নতুন আছে ${toBanglaNumber(shortage.available)}টি। কী করবেন?`}
          </p>
          <div className="flex flex-wrap gap-2">
            {shortage.fitting_days !== null ? (
              <Button
                disabled={busy}
                onClick={() => start({ ...request, total_days: shortage.fitting_days! }, false)}
              >
                {toBanglaNumber(shortage.fitting_days)} দিন করুন
              </Button>
            ) : null}
            {shortage.fitting_per_day !== null ? (
              <Button
                disabled={busy}
                onClick={() =>
                  start({ ...request, questions_per_day: shortage.fitting_per_day! }, false)
                }
              >
                দিনে {toBanglaNumber(shortage.fitting_per_day)}টি করুন
              </Button>
            ) : null}
            {shortage.total > 0 ? (
              <Button disabled={busy} onClick={() => start(request, true)}>
                আগের প্রশ্ন আবার আসুক
              </Button>
            ) : null}
          </div>
        </section>
      ) : (
        <Button type="submit" look="primary" busy={busy}>
          প্ল্যান শুরু করুন
        </Button>
      )}
    </form>
  );
}
