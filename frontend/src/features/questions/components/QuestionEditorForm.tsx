'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  History,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { formatBanglaDate } from '@/lib/date';
import {
  useCreateQuestionMutation,
  useGetQuestionDetailQuery,
  useGetQuestionMetadataQuery,
  useUpdateQuestionMutation,
} from '../api/questionsApi';
import type {
  AppearanceDraft,
  OptionKey,
  QuestionDifficulty,
  QuestionLanguage,
  QuestionStatus,
} from '../types/questions.types';
import { validateQuestionForSave } from '../utils/questionRules';
import { StatusBadge } from './StatusBadge';

const OPTION_KEYS: Array<{ key: OptionKey; labelBn: string }> = [
  { key: 'a', labelBn: 'ক' },
  { key: 'b', labelBn: 'খ' },
  { key: 'c', labelBn: 'গ' },
  { key: 'd', labelBn: 'ঘ' },
];

interface QuestionEditorFormProps {
  questionId?: string;
}

export function QuestionEditorForm({ questionId }: QuestionEditorFormProps) {
  const router = useRouter();
  const isEditMode = Boolean(questionId);

  const { data: meta } = useGetQuestionMetadataQuery();
  const {
    data: detail,
    isLoading: loadingDetail,
    isError: detailError,
  } = useGetQuestionDetailQuery(questionId ?? '', { skip: !questionId });

  const [createQuestion, { isLoading: creating }] = useCreateQuestionMutation();
  const [updateQuestion, { isLoading: updating }] = useUpdateQuestionMutation();

  const [subjectId, setSubjectId] = useState<string>('');
  const [topicId, setTopicId] = useState<string>('');
  const [passage, setPassage] = useState<string>('');
  const [questionText, setQuestionText] = useState<string>('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctOption, setCorrectOption] = useState<OptionKey | null>(null);
  const [explanation, setExplanation] = useState<string>('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('medium');
  const [language, setLanguage] = useState<QuestionLanguage>('bn');
  const [status, setStatus] = useState<QuestionStatus>('draft');
  const [answerVerified, setAnswerVerified] = useState<boolean>(false);
  const [appearances, setAppearances] = useState<AppearanceDraft[]>([]);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!detail?.question) return;
    const q = detail.question;
    setSubjectId(q.subject_id ?? '');
    setTopicId(q.topic_id ?? '');
    setPassage(q.passage ?? '');
    setQuestionText(q.question_text);
    setOptions([
      q.options[0] ?? '',
      q.options[1] ?? '',
      q.options[2] ?? '',
      q.options[3] ?? '',
    ]);
    setCorrectOption(q.correct_option);
    setExplanation(q.explanation ?? '');
    setDifficulty(q.difficulty);
    setLanguage(q.language);
    setStatus(q.status);
    setAnswerVerified(q.answer_verified);
    setAppearances(
      detail.appearances.map((a) => ({
        localId: a.id,
        exam_id: a.exam_id,
        exam_edition_id: a.exam_edition_id,
        year: a.year,
        question_number: a.question_number,
        source_label: a.source_label,
        exam_key: a.exam_key,
      }))
    );
  }, [detail]);

  const availableTopics = useMemo(() => {
    if (!meta?.topics) return [];
    const list = subjectId
      ? meta.topics.filter((t) => t.subject_id === subjectId)
      : meta.topics;
    const byId = new Map(meta.topics.map((t) => [t.id, t]));
    return list.map((t) => {
      const parent = t.parent_id ? byId.get(t.parent_id) : null;
      return {
        id: t.id,
        label: parent ? `${parent.name_bn} → ${t.name_bn}` : t.name_bn,
      };
    });
  }, [meta?.topics, subjectId]);

  const editionMap = useMemo(
    () => new Map((meta?.editions ?? []).map((ed) => [ed.id, ed])),
    [meta?.editions]
  );

  function handleOptionChange(index: number, value: string) {
    setOptions((prev) => {
      const next: [string, string, string, string] = [...prev] as [string, string, string, string];
      next[index] = value;
      return next;
    });
  }

  function handleAddAppearance() {
    const firstEdition = meta?.editions[0];
    setAppearances((prev) => [
      ...prev,
      {
        localId: `new-${Date.now()}-${prev.length}`,
        exam_id: firstEdition?.exam_id ?? null,
        exam_edition_id: firstEdition?.id ?? null,
        year: firstEdition?.year ?? new Date().getFullYear(),
        question_number: null,
        source_label: null,
        exam_key: null,
      },
    ]);
  }

  function handleRemoveAppearance(localId: string) {
    setAppearances((prev) => prev.filter((item) => item.localId !== localId));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload = {
      subject_id: subjectId || null,
      topic_id: topicId || null,
      passage: passage.trim() || null,
      question_text: questionText,
      options,
      correct_option: correctOption,
      explanation: explanation.trim() || null,
      explanation_source: detail?.question.explanation_source ?? ('manual' as const),
      difficulty,
      language,
      status,
      answer_verified: answerVerified,
      appearances: appearances.map((item) => ({
        exam_id: item.exam_id,
        exam_edition_id: item.exam_edition_id,
        year: item.year,
        question_number: item.question_number,
        source_label: item.source_label,
        exam_key: item.exam_key,
      })),
    };

    const clientError = validateQuestionForSave(payload);
    if (clientError) {
      setErrorMessage(clientError);
      return;
    }

    try {
      if (isEditMode && questionId) {
        await updateQuestion({ id: questionId, payload }).unwrap();
        setSuccessMessage('প্রশ্ন সফলভাবে হালনাগাদ এবং অডিট লগে সংরক্ষণ করা হয়েছে।');
      } else {
        const created = await createQuestion(payload).unwrap();
        setSuccessMessage('নতুন প্রশ্ন তৈরি হয়েছে!');
        router.push(`/admin/questions/${created.question.id}`);
      }
    } catch (err) {
      const msg =
        typeof err === 'object' && err !== null && 'data' in err
          ? String((err as { data: unknown }).data)
          : 'প্রশ্ন সংরক্ষণ করতে সমস্যা হয়েছে।';
      setErrorMessage(msg);
    }
  }

  if (isEditMode && loadingDetail) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-10 w-56 animate-pulse rounded-lg bg-[var(--bg-muted)]" />
        <div className="h-96 w-full animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      </div>
    );
  }

  if (isEditMode && detailError) {
    return (
      <div className="rounded-xl border border-red-300 bg-[var(--color-error-bg)] p-6 text-sm text-[var(--color-error)]">
        <p className="font-semibold">প্রশ্নটি খুঁজে পাওয়া যায়নি বা লোড করা যায়নি।</p>
        <Link
          href="/admin/questions"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"
        >
          তালিকায় ফিরে যান
        </Link>
      </div>
    );
  }

  const saving = creating || updating;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/questions"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--color-primary-hover)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>প্রশ্ন তালিকায় ফিরুন</span>
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
              {isEditMode ? 'প্রশ্ন সম্পাদনা' : 'নতুন প্রশ্ন যোগ করুন'}
            </h1>
            {isEditMode && detail?.question ? <StatusBadge status={detail.question.status} /> : null}
          </div>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-[var(--color-error-bg)] px-4 py-3 text-sm font-medium text-[var(--color-error)]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 py-3 text-sm font-medium text-[var(--color-primary-active)]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Classification & Status Card */}
        <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">শ্রেণিবিন্যাস ও স্ট্যাটাস</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                বিষয়
              </label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId('');
                }}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
              >
                <option value="">বিষয় নির্বাচন করুন</option>
                {(meta?.subjects ?? []).map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name_bn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                টপিক
              </label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
              >
                <option value="">টপিক নির্বাচন করুন</option>
                {availableTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                কঠিন্য (Difficulty)
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
              >
                <option value="easy">সহজ (Easy)</option>
                <option value="medium">মাঝারি (Medium)</option>
                <option value="hard">কঠিন (Hard)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                ভাষা
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as QuestionLanguage)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
              >
                <option value="bn">বাংলা (bn)</option>
                <option value="en">ইংরেজি (en)</option>
                <option value="mixed">মিশ্র (mixed)</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-default)] pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                স্ট্যাটাস
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuestionStatus)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)]"
              >
                <option value="draft">খসড়া (Draft)</option>
                <option value="in_review">রিভিউতে (In Review)</option>
                <option value="published">প্রকাশিত (Published)</option>
                <option value="reported">রিপোর্টকৃত (Reported)</option>
                <option value="archived">আর্কাইভড (Archived)</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-4 py-2">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    উত্তর যাচাইকৃত (answer_verified)
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    প্রকাশ করতে এটি অবশ্যই চালু থাকতে হবে
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={answerVerified}
                  onChange={(e) => setAnswerVerified(e.target.checked)}
                  className="h-5 w-5 accent-[var(--color-primary)]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Question Stem, Options, Correct Answer & Explanation */}
        <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">প্রশ্ন ও ৪টি অপশন</h2>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="question-passage"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                অনুচ্ছেদ / প্যাসেজ (ঐচ্ছিক)
              </label>
              <textarea
                id="question-passage"
                rows={2}
                value={passage}
                onChange={(e) => setPassage(e.target.value)}
                placeholder="যদি প্রশ্নটি কোনো অনুচ্ছেদ বা তথ্যের ওপর ভিত্তি করে হয়..."
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base leading-[1.7] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="question-text"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                মূল প্রশ্ন <span className="text-[var(--color-error)]">*</span>
              </label>
              <textarea
                id="question-text"
                required
                rows={3}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="প্রশ্নের মূল লেখা লিখুন..."
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base leading-[1.75] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  অপশনসমূহ (সঠিক উত্তরটির পাশে টিক দিন) <span className="text-[var(--color-error)]">*</span>
                </span>
                {correctOption ? (
                  <button
                    type="button"
                    onClick={() => setCorrectOption(null)}
                    className="text-xs font-medium text-[var(--text-secondary)] hover:underline"
                  >
                    সঠিক উত্তর মুছুন
                  </button>
                ) : null}
              </div>

              <div className="space-y-3">
                {OPTION_KEYS.map((item, idx) => {
                  const isCorrect = correctOption === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`flex items-center gap-2.5 rounded-lg border p-2 transition-colors ${
                        isCorrect
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <label className="inline-flex min-h-[44px] min-w-[54px] cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-sm font-bold text-[var(--text-primary)]">
                        <input
                          type="radio"
                          name="correct_option"
                          checked={isCorrect}
                          onChange={() => setCorrectOption(item.key)}
                          className="h-4 w-4 accent-[var(--color-primary)]"
                        />
                        <span>{item.labelBn}</span>
                      </label>
                      <input
                        type="text"
                        required
                        aria-label={`অপশন ${item.labelBn}`}
                        value={options[idx] ?? ''}
                        onChange={(e) => handleOptionChange(idx, e.target.value)}
                        placeholder={`অপশন ${item.labelBn} লিখুন`}
                        className="min-h-[44px] flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="question-explanation"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                ব্যাখ্যা (ঐচ্ছিক)
              </label>
              <textarea
                id="question-explanation"
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="সঠিক উত্তরের সংক্ষিপ্ত ও পরিষ্কার ব্যাখ্যা লিখুন..."
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base leading-[1.7] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Appearances Section */}
        <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                পরীক্ষায় আসার ইতিহাস (Appearances)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                এই প্রশ্নটি কোন পরীক্ষার কোন সংস্করণে কত নম্বর প্রশ্নে এসেছিল তা যুক্ত করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddAppearance}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3.5 text-sm font-semibold text-[var(--color-primary-active)] hover:bg-[var(--color-primary-tint)]"
            >
              <Plus className="h-4 w-4" />
              <span>পরীক্ষা যোগ করুন</span>
            </button>
          </div>

          {appearances.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[var(--border-default)] bg-[var(--bg-muted)] p-4 text-center text-sm text-[var(--text-muted)]">
              এখনো কোনো পরীক্ষার তথ্য যুক্ত করা হয়নি।
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {appearances.map((row) => (
                <div
                  key={row.localId}
                  className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      পরীক্ষার সংস্করণ (Edition)
                    </label>
                    <select
                      value={row.exam_edition_id ?? ''}
                      onChange={(e) => {
                        const ed = editionMap.get(e.target.value);
                        setAppearances((prev) =>
                          prev.map((item) =>
                            item.localId === row.localId
                              ? {
                                  ...item,
                                  exam_edition_id: ed?.id ?? null,
                                  exam_id: ed?.exam_id ?? item.exam_id,
                                  year: ed?.year ?? item.year,
                                  // The database works out a new key from the chosen exam.
                                  exam_key: null,
                                }
                              : item
                          )
                        );
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)]"
                    >
                      <option value="">{row.source_label ?? 'সংস্করণ নির্বাচন করুন'}</option>
                      {(meta?.editions ?? []).map((ed) => (
                        <option key={ed.id} value={ed.id}>
                          {ed.name_bn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">সাল</label>
                    <input
                      type="number"
                      min={1971}
                      max={2100}
                      value={row.year ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : null;
                        setAppearances((prev) =>
                          prev.map((item) =>
                            item.localId === row.localId ? { ...item, year: val } : item
                          )
                        );
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                      প্রশ্ন নম্বর
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={row.question_number ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : null;
                        setAppearances((prev) =>
                          prev.map((item) =>
                            item.localId === row.localId ? { ...item, question_number: val } : item
                          )
                        );
                      }}
                      className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base tabular-nums"
                    />
                  </div>

                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => handleRemoveAppearance(row.localId)}
                      aria-label="সারি মুছুন"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--color-error)] hover:bg-[var(--color-error-bg)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Save Bar */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {detail?.question.text_hash ? (
            <div className="font-mono text-xs text-[var(--text-muted)]">
              text_hash: {detail.question.text_hash.slice(0, 16)}...
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-base font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60 sm:w-auto"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            <span>{isEditMode ? 'পরিবর্তন সংরক্ষণ করুন' : 'প্রশ্ন সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>

      {/* Audit Log Timeline */}
      {isEditMode && detail ? (
        <section className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[var(--color-primary)]" />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              অডিট লগ ({detail.auditLogs.length})
            </h2>
          </div>

          {detail.auditLogs.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-muted)]">এখনো কোনো অডিট লগ নেই।</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {detail.auditLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold uppercase text-[var(--color-primary-active)]">
                      {log.action}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {formatBanglaDate(log.created_at)}
                    </span>
                  </div>
                  <pre className="mt-1.5 overflow-x-auto font-mono text-xs text-[var(--text-secondary)]">
                    {JSON.stringify(log.changed_fields)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
