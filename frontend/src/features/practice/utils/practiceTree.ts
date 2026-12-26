import type {
  PracticeSubjectNode,
  PracticeTaxonomy,
  PracticeTopicNode,
} from '../types/practice.types';

const sum = (nodes: PracticeTopicNode[], key: 'count' | 'done') =>
  nodes.reduce((total, node) => total + node[key], 0);

/**
 * Subjects of an exam with their topics; anything without a published question is left out.
 * `answered` has the learner's own count per topic, as far as it is known.
 */
export function buildPracticeTree(
  taxonomy: PracticeTaxonomy,
  examSlug: string | null,
  answered: Record<string, number> = {}
): PracticeSubjectNode[] {
  const exam = taxonomy.exams.find((e) => e.slug === examSlug);
  // An exam without a syllabus yet shows every subject instead of nothing.
  const allowed = exam && exam.subject_ids.length > 0 ? new Set(exam.subject_ids) : null;

  const topicsUnder = (subjectId: string, parentId: string | null): PracticeTopicNode[] =>
    taxonomy.topics
      .filter((t) => t.subject_id === subjectId && t.parent_id === parentId)
      .map((topic) => {
        const children = topicsUnder(subjectId, topic.id);
        return {
          id: topic.id,
          name_bn: topic.name_bn,
          count: (taxonomy.counts[topic.id] ?? 0) + sum(children, 'count'),
          done: (answered[topic.id] ?? 0) + sum(children, 'done'),
          children,
        };
      })
      .filter((node) => node.count > 0);

  return taxonomy.subjects
    .filter((subject) => !allowed || allowed.has(subject.id))
    .map((subject) => {
      const topics = topicsUnder(subject.id, null);
      return { ...subject, topics, count: sum(topics, 'count'), done: sum(topics, 'done') };
    })
    .filter((subject) => subject.count > 0);
}
