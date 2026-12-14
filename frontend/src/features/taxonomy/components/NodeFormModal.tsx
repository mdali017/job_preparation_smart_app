'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { validateTaxonomyBanglaName } from '../utils/taxonomyRules';

export interface NodeFormValues {
  name_bn: string;
  name_en: string;
  description_bn: string;
}

interface NodeFormModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  showDescription?: boolean;
  initialValues?: Partial<NodeFormValues>;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: NodeFormValues) => Promise<void>;
}

export function NodeFormModal({
  isOpen,
  title,
  subtitle,
  showDescription = false,
  initialValues,
  submitting,
  onClose,
  onSubmit,
}: NodeFormModalProps) {
  const [nameBn, setNameBn] = useState(initialValues?.name_bn ?? '');
  const [nameEn, setNameEn] = useState(initialValues?.name_en ?? '');
  const [descriptionBn, setDescriptionBn] = useState(initialValues?.description_bn ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNameBn(initialValues?.name_bn ?? '');
      setNameEn(initialValues?.name_en ?? '');
      setDescriptionBn(initialValues?.description_bn ?? '');
      setError(null);
    }
  }, [isOpen, initialValues]);

  if (!isOpen) return null;

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateTaxonomyBanglaName(nameBn);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    await onSubmit({
      name_bn: nameBn.trim(),
      name_en: nameEn.trim(),
      description_bn: descriptionBn.trim(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="taxonomy-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-lg sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="taxonomy-modal-title"
              className="text-lg font-semibold leading-[1.35] text-[var(--text-primary)]"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-300 bg-[var(--color-error-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-error)]"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="taxonomy-name-bn"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              বাংলা নাম <span className="text-[var(--color-error)]">*</span>
            </label>
            <input
              id="taxonomy-name-bn"
              type="text"
              required
              autoFocus
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              placeholder="যেমন: সন্ধি"
              className="w-full min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="taxonomy-name-en"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              ইংরেজি নাম (ঐচ্ছিক)
            </label>
            <input
              id="taxonomy-name-en"
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Sandhi"
              className="w-full min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>

          {showDescription ? (
            <div>
              <label
                htmlFor="taxonomy-desc-bn"
                className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
              >
                সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)
              </label>
              <textarea
                id="taxonomy-desc-bn"
                rows={2}
                value={descriptionBn}
                onChange={(e) => setDescriptionBn(e.target.value)}
                placeholder="পরীক্ষা সম্পর্কে সংক্ষিপ্ত তথ্য"
                className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] sm:w-auto"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-60 sm:w-auto"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>সংরক্ষণ করুন</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
