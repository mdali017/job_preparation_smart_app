import type {
  PracticeSubjectNode,
  PracticeTaxonomy,
  PracticeTopicNode,
} from '../types/practice.types';

/** Subjects of an exam with their topics; anything without a published question is left out. */
export function buildPracticeTree(
  taxonomy: PracticeTaxonomy,
  examSlug: string | null
): PracticeSubjectNode[] {
  const exam = taxonomy.exams.find((e) => e.slug === examSlug);
  // An exam without a syllabus yet shows every subject instead of nothing.
  const allowed = exam && exam.subject_ids.length > 0 ? new Set(exam.subject_ids) : null;

  const topicsUnder = (subjectId: string, parentId: string | null): PracticeTopicNode[] =>
    taxonomy.topics
      .filter((t) => t.subject_id === subjectId && t.parent_id === parentId)
      .map((topic) => {
        const children = topicsUnder(subjectId, topic.id);
        const own = taxonomy.counts[topic.id] ?? 0;
        return {
          id: topic.id,
          name_bn: topic.name_bn,
          count: own + children.reduce((sum, child) => sum + child.count, 0),
          children,
        };
      })
      .filter((node) => node.count > 0);

  return taxonomy.subjects
    .filter((subject) => !allowed || allowed.has(subject.id))
    .map((subject) => {
      const topics = topicsUnder(subject.id, null);
      return { ...subject, topics, count: topics.reduce((sum, t) => sum + t.count, 0) };
    })
    .filter((subject) => subject.count > 0);
}
