import { CheckCircle2, Clock } from 'lucide-react';
import type { QuestionStatus } from '../types/questions.types';
import { QUESTION_STATUS_META } from '../utils/questionRules';

export function StatusBadge({ status }: { status: QuestionStatus }) {
  const meta = QUESTION_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
    >
      {meta.labelBn}
    </span>
  );
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-primary-active)]">
      <CheckCircle2 className="h-3.5 w-3.5" />
      <span>যাচাইকৃত</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
      <Clock className="h-3.5 w-3.5" />
      <span>অযাচাইকৃত</span>
    </span>
  );
}
