import { toBanglaNumber } from '@/lib/banglaNumber';

interface Appearance {
  exam_id: string | null;
  exam_edition_id: string | null;
  source_label: string | null;
  year: number | null;
}

/** One readable exam name: the known edition, else the name as the book printed it. */
export function describeExam(
  appearance: Appearance,
  exams: ReadonlyArray<{ id: string; name_bn: string }>,
  editions: ReadonlyArray<{ id: string; name_bn: string }>
): string {
  const name =
    editions.find((e) => e.id === appearance.exam_edition_id)?.name_bn ??
    appearance.source_label ??
    exams.find((e) => e.id === appearance.exam_id)?.name_bn ??
    'অজানা পরীক্ষা';
  if (appearance.year === null) return name;
  const year = toBanglaNumber(appearance.year);
  return name.includes(year) || name.includes(String(appearance.year)) ? name : `${name} (${year})`;
}
