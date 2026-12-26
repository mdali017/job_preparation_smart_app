import { normalizeQuestionSegment } from '@/features/questions/utils/questionRules';
import type {
  ExamDependencyCounts,
  ListedTopic,
  SubjectDependencyCounts,
  TopicDependencyCounts,
  TopicRow,
  TopicTreeNode,
} from '../types/taxonomy.types';

/**
 * Finds a topic of the subject that already has this name. Spaces and punctuation do not
 * count: "শিল্প বিপ্লব" and "শিল্পবিপ্লব" are one topic.
 */
export function findTopicByName<T extends Pick<TopicRow, 'subject_id' | 'name_bn'>>(
  topics: readonly T[],
  subjectId: string,
  name: string
): T | null {
  const nameKey = (value: string) => normalizeQuestionSegment(value).replaceAll(' ', '');
  const wanted = nameKey(name);
  return topics.find((t) => t.subject_id === subjectId && nameKey(t.name_bn) === wanted) ?? null;
}

export function validateTaxonomyBanglaName(nameBn: string): string | null {
  const trimmed = nameBn.trim();
  if (!trimmed) {
    return 'বাংলা নাম অবশ্যই দিতে হবে।';
  }
  if (trimmed.length > 150) {
    return 'বাংলা নাম ১৫০ অক্ষরের বেশি হতে পারবে না।';
  }
  return null;
}

export function buildTaxonomySlug(
  nameEn: string | null | undefined,
  nameBn: string,
  prefix: string
): string {
  const base = (nameEn || nameBn)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (base.length >= 2) {
    return base;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

export function getDeleteExamBlockReason(counts: ExamDependencyCounts): string | null {
  if (counts.questionAppearancesCount > 0) {
    return `এই পরীক্ষায় ${counts.questionAppearancesCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`;
  }
  if (counts.editionsCount > 0) {
    return `এই পরীক্ষার অধীনে ${counts.editionsCount}টি সংস্করণ (edition) রয়েছে। আগে সেগুলো সরিয়ে নিন।`;
  }
  return null;
}

export function getDeleteSubjectBlockReason(counts: SubjectDependencyCounts): string | null {
  if (counts.questionsCount > 0) {
    return `এই বিষয়ে ${counts.questionsCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`;
  }
  if (counts.topicsCount > 0) {
    return `এই বিষয়ের অধীনে ${counts.topicsCount}টি টপিক আছে। আগে টপিকগুলো মুছে ফেলুন।`;
  }
  if (counts.syllabiCount > 0) {
    return `এই বিষয়টি ${counts.syllabiCount}টি পরীক্ষার সিলেবাসে যুক্ত আছে। আগে সিলেবাস থেকে সরান।`;
  }
  return null;
}

export function getDeleteTopicBlockReason(counts: TopicDependencyCounts): string | null {
  if (counts.questionsCount > 0) {
    return `এই টপিকে ${counts.questionsCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`;
  }
  if (counts.childTopicsCount > 0) {
    return `এই টপিকের অধীনে ${counts.childTopicsCount}টি সাবটপিক আছে। আগে সাবটপিকগুলো মুছে ফেলুন।`;
  }
  return null;
}

export function buildTopicTree(topics: TopicRow[], subjectId: string): TopicTreeNode[] {
  const subjectTopics = topics
    .filter((topic) => topic.subject_id === subjectId)
    .sort((a, b) => a.sort_order - b.sort_order || a.name_bn.localeCompare(b.name_bn));

  const nodeMap = new Map<string, TopicTreeNode>();
  for (const topic of subjectTopics) {
    nodeMap.set(topic.id, { ...topic, children: [] });
  }

  const roots: TopicTreeNode[] = [];
  for (const topic of subjectTopics) {
    const node = nodeMap.get(topic.id);
    if (!node) continue;

    if (topic.parent_id && nodeMap.has(topic.parent_id)) {
      nodeMap.get(topic.parent_id)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

/** Every topic right below the one above it, the way a long list has to be read. */
export function listTopicsAsTree(topics: TopicRow[]): ListedTopic[] {
  const flatten = (nodes: TopicTreeNode[], depth: number): ListedTopic[] =>
    nodes.flatMap(({ children, ...topic }) => [
      { ...topic, depth },
      ...flatten(children, depth + 1),
    ]);
  return [...new Set(topics.map((topic) => topic.subject_id))].flatMap((subjectId) =>
    flatten(buildTopicTree(topics, subjectId), 0)
  );
}

/** For `<option>`, which ignores ordinary spaces and any padding. */
export function indentedTopicName(topic: Pick<ListedTopic, 'depth' | 'name_bn'>): string {
  return '\u2003'.repeat(topic.depth) + topic.name_bn;
}

export function swapSortOrderPair<T extends { id: string; sort_order: number }>(
  siblings: T[],
  index: number,
  direction: 'up' | 'down'
): Array<{ id: string; sort_order: number }> | null {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  const current = siblings[index];
  const neighbor = siblings[targetIndex];
  if (!current || !neighbor) {
    return null;
  }

  const currentOrder = current.sort_order === neighbor.sort_order ? index : current.sort_order;
  const neighborOrder = current.sort_order === neighbor.sort_order ? targetIndex : neighbor.sort_order;

  return [
    { id: current.id, sort_order: neighborOrder },
    { id: neighbor.id, sort_order: currentOrder },
  ];
}
