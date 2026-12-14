'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Plus, Trash2 } from 'lucide-react';
import type { ExamRow, ExamSyllabusRow, SubjectRow } from '../types/taxonomy.types';

interface ExamSyllabusEditorProps {
  exam: ExamRow | null;
  subjects: SubjectRow[];
  syllabi: ExamSyllabusRow[];
  onSaveRow: (input: {
    exam_id: string;
    subject_id: string;
    question_count: number;
    marks: number;
    sort_order: number;
  }) => Promise<void>;
  onDeleteRow: (syllabusId: string) => Promise<void>;
}

interface DraftValues {
  question_count: string;
  marks: string;
}

export function ExamSyllabusEditor({
  exam,
  subjects,
  syllabi,
  onSaveRow,
  onDeleteRow,
}: ExamSyllabusEditorProps) {
  const [drafts, setDrafts] = useState<Record<string, DraftValues>>({});
  const [savingSubjectId, setSavingSubjectId] = useState<string | null>(null);
  const [newSubjectId, setNewSubjectId] = useState<string>('');
  const [newCount, setNewCount] = useState('25');
  const [newMarks, setNewMarks] = useState('25');

  const examSyllabi = useMemo(() => {
    if (!exam) return [];
    return syllabi
      .filter((item) => item.exam_id === exam.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [exam, syllabi]);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const availableSubjects = useMemo(() => {
    const usedIds = new Set(examSyllabi.map((item) => item.subject_id));
    return subjects.filter((subject) => !usedIds.has(subject.id));
  }, [examSyllabi, subjects]);

  useEffect(() => {
    const nextDrafts: Record<string, DraftValues> = {};
    for (const row of examSyllabi) {
      nextDrafts[row.subject_id] = {
        question_count: String(row.question_count),
        marks: String(row.marks),
      };
    }
    setDrafts(nextDrafts);
  }, [examSyllabi]);

  useEffect(() => {
    setNewSubjectId(availableSubjects[0]?.id ?? '');
  }, [availableSubjects]);

  if (!exam) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] p-6 text-center text-sm text-[var(--text-secondary)]">
        সিলেবাস সম্পাদনা করতে বাম প্যানেল থেকে একটি পরীক্ষা নির্বাচন করুন।
      </div>
    );
  }

  const totalQuestions = examSyllabi.reduce((sum, item) => sum + item.question_count, 0);
  const totalMarks = examSyllabi.reduce((sum, item) => sum + Number(item.marks), 0);

  async function handleSaveExisting(row: ExamSyllabusRow) {
    if (!exam) return;
    const draft = drafts[row.subject_id];
    const qCount = Math.max(0, Math.floor(Number(draft?.question_count ?? row.question_count)));
    const marks = Math.max(0, Number(draft?.marks ?? row.marks));
    setSavingSubjectId(row.subject_id);
    try {
      await onSaveRow({
        exam_id: exam.id,
        subject_id: row.subject_id,
        question_count: Number.isFinite(qCount) ? qCount : 0,
        marks: Number.isFinite(marks) ? marks : 0,
        sort_order: row.sort_order,
      });
    } finally {
      setSavingSubjectId(null);
    }
  }

  async function handleAddSubjectRow() {
    if (!exam || !newSubjectId) return;
    const qCount = Math.max(0, Math.floor(Number(newCount)));
    const marks = Math.max(0, Number(newMarks));
    setSavingSubjectId(newSubjectId);
    try {
      await onSaveRow({
        exam_id: exam.id,
        subject_id: newSubjectId,
        question_count: Number.isFinite(qCount) ? qCount : 0,
        marks: Number.isFinite(marks) ? marks : 0,
        sort_order: examSyllabi.length + 1,
      });
    } finally {
      setSavingSubjectId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            {exam.name_bn} — সিলেবাস মানবণ্টন
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            মক টেস্ট তৈরির সময় এই বিষয়ভিত্তিক অনুপাত ব্যবহৃত হবে।
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm font-semibold tabular-nums text-[var(--color-primary-active)]">
          <span>মোট প্রশ্ন: {totalQuestions}</span>
          <span>•</span>
          <span>মোট নম্বর: {totalMarks}</span>
        </div>
      </div>

      {examSyllabi.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] p-5 text-center text-sm text-[var(--text-secondary)]">
          এই পরীক্ষার সিলেবাসে এখনো কোনো বিষয় যোগ করা হয়নি। নিচ থেকে বিষয় যোগ করুন।
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border border-[var(--border-default)] md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">বিষয়</th>
                  <th className="px-4 py-3 font-semibold">প্রশ্ন সংখ্যা</th>
                  <th className="px-4 py-3 font-semibold">নম্বর</th>
                  <th className="px-4 py-3 text-right font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] bg-[var(--bg-surface)]">
                {examSyllabi.map((row) => {
                  const subject = subjectMap.get(row.subject_id);
                  const draft = drafts[row.subject_id] ?? {
                    question_count: String(row.question_count),
                    marks: String(row.marks),
                  };
                  const isSaving = savingSubjectId === row.subject_id;
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {subject?.name_bn ?? 'অজানা বিষয়'}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          aria-label={`${subject?.name_bn ?? ''} প্রশ্ন সংখ্যা`}
                          value={draft.question_count}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.subject_id]: { ...draft, question_count: e.target.value },
                            }))
                          }
                          className="min-h-[44px] w-28 rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base tabular-nums text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          step="0.5"
                          aria-label={`${subject?.name_bn ?? ''} নম্বর`}
                          value={draft.marks}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.subject_id]: { ...draft, marks: e.target.value },
                            }))
                          }
                          className="min-h-[44px] w-28 rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base tabular-nums text-[var(--text-primary)]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveExisting(row)}
                            disabled={isSaving}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
                          >
                            {isSaving ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                            <span>সেভ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRow(row.id)}
                            aria-label={`${subject?.name_bn ?? ''} সিলেবাস থেকে সরান`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="space-y-3 md:hidden">
            {examSyllabi.map((row) => {
              const subject = subjectMap.get(row.subject_id);
              const draft = drafts[row.subject_id] ?? {
                question_count: String(row.question_count),
                marks: String(row.marks),
              };
              const isSaving = savingSubjectId === row.subject_id;
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="font-semibold text-[var(--text-primary)]">
                    {subject?.name_bn ?? 'অজানা বিষয়'}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        প্রশ্ন সংখ্যা
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={draft.question_count}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.subject_id]: { ...draft, question_count: e.target.value },
                          }))
                        }
                        className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                        নম্বর
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        step="0.5"
                        value={draft.marks}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [row.subject_id]: { ...draft, marks: e.target.value },
                          }))
                        }
                        className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3 text-base tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveExisting(row)}
                      disabled={isSaving}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 text-sm font-semibold text-white"
                    >
                      {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      <span>সেভ করুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      aria-label="সিলেবাস থেকে সরান"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--color-error)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {availableSubjects.length > 0 ? (
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-muted)] p-4">
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            সিলেবাসে নতুন বিষয় যুক্ত করুন
          </h4>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <select
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                aria-label="বিষয় নির্বাচন করুন"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)]"
              >
                {availableSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name_bn}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                min={0}
                max={500}
                value={newCount}
                onChange={(e) => setNewCount(e.target.value)}
                placeholder="প্রশ্ন"
                aria-label="প্রশ্ন সংখ্যা"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                min={0}
                max={1000}
                step="0.5"
                value={newMarks}
                onChange={(e) => setNewMarks(e.target.value)}
                placeholder="নম্বর"
                aria-label="নম্বর"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={handleAddSubjectRow}
                disabled={!newSubjectId || savingSubjectId === newSubjectId}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>যোগ করুন</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
