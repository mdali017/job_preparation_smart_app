'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { ExamRow } from '../types/taxonomy.types';

interface ExamListPanelProps {
  exams: ExamRow[];
  selectedExamId: string | null;
  onSelectExam: (examId: string) => void;
  onAddExam: () => void;
  onEditExam: (exam: ExamRow) => void;
  onDeleteExam: (exam: ExamRow) => void;
}

export function ExamListPanel({
  exams,
  selectedExamId,
  onSelectExam,
  onAddExam,
  onEditExam,
  onDeleteExam,
}: ExamListPanelProps) {
  return (
    <aside className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold leading-[1.35] text-[var(--text-primary)]">
            পরীক্ষাসমূহ
          </h2>
          <p className="text-xs text-[var(--text-muted)]">মোট {exams.length}টি পরীক্ষা</p>
        </div>
        <button
          type="button"
          onClick={onAddExam}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন পরীক্ষা</span>
        </button>
      </div>

      {exams.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] p-4 text-center text-sm text-[var(--text-secondary)]">
          এখনো কোনো পরীক্ষা যোগ করা হয়নি।
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {exams.map((exam) => {
            const isSelected = exam.id === selectedExamId;
            return (
              <li
                key={exam.id}
                className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                  isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectExam(exam.id)}
                  className="min-h-[44px] flex-1 text-left"
                >
                  <div
                    className={`text-[15px] font-semibold ${
                      isSelected ? 'text-[var(--color-primary-active)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {exam.name_bn}
                  </div>
                  {exam.name_en ? (
                    <div className="text-xs text-[var(--text-muted)]">{exam.name_en}</div>
                  ) : null}
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditExam(exam)}
                    aria-label={`${exam.name_bn} সম্পাদনা`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExam(exam)}
                    aria-label={`${exam.name_bn} মুছুন`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
