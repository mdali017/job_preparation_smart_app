'use client';

import { useState, type FormEvent } from 'react';
import { Button, ErrorNote, FIELD, LABEL, TEXT_AREA } from '@/components/ui/formControls';
import { useReportQuestionMutation } from '@/features/practice/api/practiceApi';
import { REPORT_REASONS, type ReportReason } from '@/features/practice/types/practice.types';
import { errorText } from '@/lib/backendQuery';

export function ReportForm({ questionId, onClose }: { questionId: string; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason>('wrong_answer');
  const [note, setNote] = useState('');
  const [report, { isLoading, isSuccess, error }] = useReportQuestionMutation();

  if (isSuccess) {
    return (
      <p role="status" className="text-sm font-medium text-[var(--color-success)]">
        ধন্যবাদ। আমরা প্রশ্নটি আবার দেখব।
      </p>
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void report({ questionId, reason, note });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg bg-[var(--bg-muted)] p-3">
      <label className="block">
        <span className={LABEL}>কী ভুল আছে?</span>
        <select
          value={reason}
          onChange={(event) => setReason(event.target.value as ReportReason)}
          className={FIELD}
        >
          {Object.entries(REPORT_REASONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={LABEL}>বিস্তারিত (ঐচ্ছিক)</span>
        <textarea
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className={TEXT_AREA}
        />
      </label>
      <ErrorNote>{error ? errorText(error) : null}</ErrorNote>
      <div className="flex gap-2">
        <Button type="submit" look="primary" busy={isLoading}>
          পাঠান
        </Button>
        <Button onClick={onClose}>বাতিল</Button>
      </div>
    </form>
  );
}
