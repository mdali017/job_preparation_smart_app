'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, RotateCw, Trash2 } from 'lucide-react';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { randomId } from '@/lib/randomId';
import {
  uploadPageImage,
  useCreateImportMutation,
  useGetImportSetupQuery,
  useProcessImportMutation,
} from '../api/importsApi';
import type { ImportSourceType } from '../types/imports.types';
import {
  findFileProblem,
  isPdf,
  MAX_PAGES,
  pagePath,
  preparePageImage,
  turnRight,
  type Rotation,
} from '../utils/pageImages';
import { pdfToImages } from '../utils/pdfPages';
import { Button, CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';

interface ChosenPage {
  key: string;
  file: File;
  preview: string;
  rotation: Rotation;
  /** Wider than high, which for a page usually means it was photographed sideways. */
  isWide?: boolean;
}

const SOURCE_TYPES: Array<{ value: ImportSourceType; label: string; hint: string }> = [
  {
    value: 'book_page',
    label: 'বইয়ের পাতা',
    hint: 'নোট ও প্রশ্ন দুটোই তৈরি হবে। প্রশ্নের পাশে লেখা পরীক্ষার নামও থাকবে।',
  },
  {
    value: 'question_paper',
    label: 'পুরো প্রশ্নপত্র',
    hint: 'যেমন ২৪তম বিসিএস। যে প্রশ্ন আগে থেকে আছে সেটি আবার তৈরি হবে না।',
  },
];

const toNumber = (value: string) => (value ? Number(value) : null);

export function NewImportForm() {
  const router = useRouter();
  const { data: meta } = useGetQuestionMetadataQuery();
  const { data: setup } = useGetImportSetupQuery();
  const [createImport] = useCreateImportMutation();
  const [processImport] = useProcessImportMutation();

  const [sourceType, setSourceType] = useState<ImportSourceType>('book_page');
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [examId, setExamId] = useState('');
  const [edition, setEdition] = useState('');
  const [year, setYear] = useState('');
  const [pages, setPages] = useState<ChosenPage[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [readingPdf, setReadingPdf] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  useEffect(() => () => pagesRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  async function addFiles(files: File[]) {
    const problems = files.flatMap((file) => findFileProblem(file) ?? []);
    const images: File[] = [];
    let room = MAX_PAGES - pages.length;
    let left = 0;
    for (const file of files.filter((f) => findFileProblem(f) === null)) {
      if (!isPdf(file)) {
        if (room > 0) images.push(file);
        else left += 1;
        room -= 1;
        continue;
      }
      try {
        const pdf = await pdfToImages(file, Math.max(room, 0), (done, total) =>
          setReadingPdf(`পিডিএফ খোলা হচ্ছে: পাতা ${toBanglaNumber(done)}/${toBanglaNumber(total)}`)
        );
        images.push(...pdf.images);
        left += pdf.totalPages - pdf.images.length;
        room -= pdf.images.length;
      } catch (err) {
        problems.push(errorText(err, `${file.name}: পিডিএফটি খোলা যাচ্ছে না।`));
      }
    }
    setReadingPdf(null);
    if (left > 0) {
      problems.push(
        `একবারে সর্বোচ্চ ${toBanglaNumber(MAX_PAGES)}টি পাতা দেওয়া যাবে। বাকি ${toBanglaNumber(left)}টি আলাদা করে দিন।`
      );
    }
    setError(problems.join(' ') || null);
    setPages((prev) => [
      ...prev,
      ...images.map((file) => ({
        key: randomId(),
        file,
        preview: URL.createObjectURL(file),
        rotation: 0 as Rotation,
      })),
    ]);
  }

  function removePage(page: ChosenPage) {
    URL.revokeObjectURL(page.preview);
    setPages((prev) => prev.filter((p) => p.key !== page.key));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const isPaper = sourceType === 'question_paper';
    if (pages.length === 0) return setError('অন্তত একটি ছবি দিন।');
    if (isPaper && !edition && !year) return setError('কততম পরীক্ষা অথবা সাল লিখুন।');

    const id = randomId();
    try {
      for (const [index, page] of pages.entries()) {
        setProgress(`ছবি ${toBanglaNumber(index + 1)}/${toBanglaNumber(pages.length)} পাঠানো হচ্ছে`);
        await uploadPageImage(pagePath(id, index), await preparePageImage(page.file, page.rotation));
      }
      setProgress('সংরক্ষণ হচ্ছে');
      await createImport({
        id,
        source_type: sourceType,
        title: title.trim(),
        exam_id: isPaper ? examId || null : null,
        edition_number: isPaper ? toNumber(edition) : null,
        year: isPaper ? toNumber(year) : null,
        default_subject_id: subjectId || null,
        default_topic_id: topicId || null,
        pages: pages.map((page, index) => ({
          image_path: pagePath(id, index),
          original_name: page.file.name,
        })),
      }).unwrap();
      // The review page shows a retry button, so a failed start is not an error here.
      if (setup?.gemini_configured) await processImport({ importId: id });
      router.push(`/admin/imports/${id}/review`);
    } catch (err) {
      setError(errorText(err));
      setProgress(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">নতুন ছবি দিন</h1>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className={LABEL}>কীসের ছবি?</legend>
        {SOURCE_TYPES.map((type) => (
          <label
            key={type.value}
            className={`${CARD} flex cursor-pointer gap-3 has-checked:border-[var(--color-primary)] has-checked:bg-[var(--color-primary-soft)]`}
          >
            <input
              type="radio"
              name="source_type"
              value={type.value}
              checked={sourceType === type.value}
              onChange={() => setSourceType(type.value)}
              className="mt-1.5 h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>
              <span className="block text-base font-semibold text-[var(--text-primary)]">
                {type.label}
              </span>
              <span className="block text-sm text-[var(--text-secondary)]">{type.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className={`${CARD} grid gap-4 sm:grid-cols-2`}>
        <label className="sm:col-span-2">
          <span className={LABEL}>নাম</span>
          <input
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              sourceType === 'book_page' ? 'যেমন: বৈশ্বিক ইতিহাস, পৃষ্ঠা ২১–২৪' : 'যেমন: ২৪তম বিসিএস প্রিলিমিনারি'
            }
            className={FIELD}
          />
        </label>

        {sourceType === 'question_paper' ? (
          <>
            <label className="sm:col-span-2">
              <span className={LABEL}>পরীক্ষা</span>
              <select
                required
                value={examId}
                onChange={(event) => setExamId(event.target.value)}
                className={FIELD}
              >
                <option value="">পরীক্ষা নির্বাচন করুন</option>
                {meta?.exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name_bn}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={LABEL}>কততম (যেমন 24)</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={edition}
                onChange={(event) => setEdition(event.target.value)}
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>সাল (যেমন 2003)</span>
              <input
                type="number"
                min={1971}
                max={2100}
                value={year}
                onChange={(event) => setYear(event.target.value)}
                className={FIELD}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              <span className={LABEL}>বিষয়</span>
              <select
                required
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setTopicId('');
                }}
                className={FIELD}
              >
                <option value="">বিষয় নির্বাচন করুন</option>
                {meta?.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name_bn}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={LABEL}>টপিক (সব পাতা এক টপিকের হলে)</span>
              <select
                value={topicId}
                disabled={!subjectId}
                onChange={(event) => setTopicId(event.target.value)}
                className={FIELD}
              >
                <option value="">পরে ঠিক করব</option>
                {meta?.topics
                  .filter((topic) => topic.subject_id === subjectId)
                  .map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name_bn}
                    </option>
                  ))}
              </select>
            </label>
          </>
        )}
      </div>

      <div className={`${CARD} space-y-4`}>
        <label className="flex min-h-[7rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-4 text-center focus-within:outline-2">
          <ImagePlus aria-hidden="true" className="h-6 w-6 text-[var(--color-primary)]" />
          <span className="text-base font-semibold text-[var(--text-primary)]">
            ছবি বা PDF বেছে নিন
          </span>
          <span role="status" className="text-sm text-[var(--text-secondary)]">
            {readingPdf ?? 'একসাথে অনেকগুলো দেওয়া যাবে। ভালো আলোয় সোজা করে ছবি তুলুন।'}
          </span>
          <input
            type="file"
            multiple
            disabled={readingPdf !== null || progress !== null}
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            onChange={(event) => {
              void addFiles(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
        </label>

        {pages.some((page) => page.isWide && page.rotation % 180 === 0) ? (
          <p className="rounded-lg bg-[var(--color-warning-bg)] px-3 py-2.5 text-sm text-[var(--color-warning)]">
            কোনো কোনো ছবি কাত মনে হচ্ছে। ঘোরানোর বোতাম চেপে লেখা সোজা করে নিন, নইলে ভুল পড়া হতে
            পারে।
          </p>
        ) : null}
        {pages.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pages.map((page, index) => (
              <li
                key={page.key}
                className="overflow-hidden rounded-lg border border-[var(--border-default)]"
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden bg-[var(--bg-muted)]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a chosen file */}
                  <img
                    src={page.preview}
                    alt={`পাতা ${toBanglaNumber(index + 1)}: ${page.file.name}`}
                    onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                      if (naturalWidth <= naturalHeight || page.isWide) return;
                      setPages((prev) =>
                        prev.map((p) => (p.key === page.key ? { ...p, isWide: true } : p))
                      );
                    }}
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="pl-2 text-sm tabular-nums text-[var(--text-secondary)]">
                    {toBanglaNumber(index + 1)}
                  </span>
                  <span>
                    <button
                      type="button"
                      aria-label="ছবি ঘোরান"
                      onClick={() =>
                        setPages((prev) =>
                          prev.map((p) =>
                            p.key === page.key ? { ...p, rotation: turnRight(p.rotation) } : p
                          )
                        )
                      }
                      className="inline-flex h-11 w-11 items-center justify-center text-[var(--text-primary)]"
                    >
                      <RotateCw aria-hidden="true" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="ছবি বাদ দিন"
                      onClick={() => removePage(page)}
                      className="inline-flex h-11 w-11 items-center justify-center text-[var(--color-error)]"
                    >
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" look="primary" busy={progress !== null} disabled={readingPdf !== null}>
        {progress ?? (setup?.gemini_configured ? 'আপলোড করে পড়া শুরু করুন' : 'আপলোড করুন')}
      </Button>
    </form>
  );
}
