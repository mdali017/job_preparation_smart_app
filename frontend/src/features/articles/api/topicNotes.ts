import { loadExamHistory } from '@/lib/examHistory';
import { createClient } from '@/lib/supabase/server';
import type { LearnerQuestion } from '@/features/practice/types/practice.types';
import type { NoteBlock } from '../types/articles.types';

/** Server-side reads for the learner note pages. Row level security applies to all of them. */
const QUESTION_LIMIT = 50;
const NOTE_LIMIT = 200;

export interface NoteListItem {
  article_id: string;
  topic_id: string;
  topic_name: string;
  summary: string;
  importance: number;
}

export interface SubjectNotes {
  id: string;
  name: string;
  notes: NoteListItem[];
}

export async function getPublishedNotes(): Promise<SubjectNotes[]> {
  const supabase = await createClient();
  const [articles, subjects] = await Promise.all([
    supabase
      .from('articles')
      .select('id, topic_id, one_line_summary, importance')
      .eq('status', 'published')
      .order('importance', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(NOTE_LIMIT),
    supabase.from('subjects').select('id, name_bn').order('sort_order', { ascending: true }),
  ]);
  if (articles.error) throw new Error(articles.error.message);

  const { data: topics } = await supabase
    .from('topics')
    .select('id, subject_id, name_bn')
    .in('id', articles.data.map((a) => a.topic_id));
  const topicById = new Map((topics ?? []).map((t) => [t.id, t]));

  return (subjects.data ?? [])
    .map((subject) => ({
      id: subject.id,
      name: subject.name_bn,
      notes: articles.data.flatMap((article) => {
        const topic = topicById.get(article.topic_id);
        return topic?.subject_id === subject.id
          ? [
              {
                article_id: article.id,
                topic_id: topic.id,
                topic_name: topic.name_bn,
                summary: article.one_line_summary,
                importance: article.importance,
              },
            ]
          : [];
      }),
    }))
    .filter((subject) => subject.notes.length > 0);
}

export interface TopicNote {
  topic_id: string;
  /** Null when the topic has no published note. */
  article_id: string | null;
  topic_name: string;
  subject_name: string | null;
  summary: string | null;
  importance: number;
  blocks: NoteBlock[];
  questions: LearnerQuestion[];
  has_more_questions: boolean;
}

export async function getTopicNote(topicId: string): Promise<TopicNote | null> {
  const supabase = await createClient();
  const { data: topic } = await supabase
    .from('topics')
    .select('id, subject_id, name_bn')
    .eq('id', topicId)
    .maybeSingle();
  if (!topic) return null;

  const [subject, article, prompts] = await Promise.all([
    supabase.from('subjects').select('name_bn').eq('id', topic.subject_id).maybeSingle(),
    supabase
      .from('articles')
      .select('id, one_line_summary, importance, blocks')
      .eq('topic_id', topicId)
      .eq('status', 'published')
      .maybeSingle(),
    // This view leaves out the correct option and the explanation.
    supabase
      .from('learner_question_prompts')
      .select('id, passage, question_text, options')
      .eq('topic_id', topicId)
      .order('created_at', { ascending: true })
      .limit(QUESTION_LIMIT + 1),
  ]);
  if (article.error) throw new Error(article.error.message);
  if (prompts.error) throw new Error(prompts.error.message);
  const shown = prompts.data.slice(0, QUESTION_LIMIT);
  const history = await loadExamHistory(supabase, shown.map((p) => p.id));

  return {
    topic_id: topic.id,
    article_id: article.data?.id ?? null,
    topic_name: topic.name_bn,
    subject_name: subject.data?.name_bn ?? null,
    summary: article.data?.one_line_summary ?? null,
    importance: article.data?.importance ?? 0,
    // The backend checks every block against its schema before saving.
    blocks: (article.data?.blocks ?? []) as unknown as NoteBlock[],
    questions: shown
      .map((prompt) => ({ ...prompt, exams: history.get(prompt.id) ?? [] }))
      .sort((a, b) => b.exams.length - a.exams.length),
    has_more_questions: prompts.data.length > QUESTION_LIMIT,
  };
}
