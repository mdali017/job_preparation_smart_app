import type { SupabaseClient } from '@supabase/supabase-js';
import { describeExam } from '@/lib/examNames';
import type { Database } from '@/types/database.types';

/** Names of the exams each question appeared in. Works with the browser and server client. */
export async function loadExamHistory(
  supabase: SupabaseClient<Database>,
  questionIds: readonly string[]
): Promise<Map<string, string[]>> {
  const history = new Map<string, string[]>();
  if (questionIds.length === 0) return history;
  const [appearances, exams, editions] = await Promise.all([
    supabase
      .from('question_appearances')
      .select('question_id, exam_id, exam_edition_id, source_label, year')
      .in('question_id', [...questionIds]),
    supabase.from('exams').select('id, name_bn'),
    supabase.from('exam_editions').select('id, name_bn'),
  ]);
  for (const row of appearances.data ?? []) {
    const name = describeExam(row, exams.data ?? [], editions.data ?? []);
    history.set(row.question_id, [...(history.get(row.question_id) ?? []), name]);
  }
  return history;
}
