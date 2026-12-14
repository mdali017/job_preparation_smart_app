import { cacheStore } from '../../core/cache/cache.js';
import { AppError } from '../../core/errors/AppError.js';
import { TaxonomyRepository } from './taxonomy.repository.js';
import type {
  CreateExamInput,
  CreateSubjectInput,
  CreateTopicInput,
  ExamDependencyCounts,
  ExamDto,
  ExamSyllabusDto,
  ReorderItemInput,
  SubjectDependencyCounts,
  SubjectDto,
  TaxonomyTreeDto,
  TopicDependencyCounts,
  TopicDto,
  UpdateExamInput,
  UpdateSubjectInput,
  UpdateTopicInput,
  UpsertSyllabusItemInput,
} from './taxonomy.types.js';

const TAXONOMY_TREE_CACHE_KEY = 'taxonomy:tree';
const TAXONOMY_TTL_SECONDS = 300;

export function buildSlug(nameEn: string | null | undefined, nameBn: string, prefix: string): string {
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

export function assertCanDeleteExam(counts: ExamDependencyCounts): void {
  if (counts.questionAppearancesCount > 0) {
    throw new AppError(
      `এই পরীক্ষায় ${counts.questionAppearancesCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`,
      409,
      'CONFLICT'
    );
  }
  if (counts.editionsCount > 0) {
    throw new AppError(
      `এই পরীক্ষার অধীনে ${counts.editionsCount}টি সংস্করণ (edition) আছে। আগে সেগুলো সরান।`,
      409,
      'CONFLICT'
    );
  }
}

export function assertCanDeleteSubject(counts: SubjectDependencyCounts): void {
  if (counts.questionsCount > 0) {
    throw new AppError(
      `এই বিষয়ে ${counts.questionsCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`,
      409,
      'CONFLICT'
    );
  }
  if (counts.topicsCount > 0) {
    throw new AppError(
      `এই বিষয়ের অধীনে ${counts.topicsCount}টি টপিক আছে। আগে টপিকগুলো মুছে ফেলুন।`,
      409,
      'CONFLICT'
    );
  }
  if (counts.syllabiCount > 0) {
    throw new AppError(
      `এই বিষয়টি ${counts.syllabiCount}টি পরীক্ষার সিলেবাসে যুক্ত আছে। আগে সিলেবাস থেকে সরান।`,
      409,
      'CONFLICT'
    );
  }
}

export function assertCanDeleteTopic(counts: TopicDependencyCounts): void {
  if (counts.questionsCount > 0) {
    throw new AppError(
      `এই টপিকে ${counts.questionsCount}টি প্রশ্ন যুক্ত আছে, তাই এটি মুছে ফেলা যাবে না।`,
      409,
      'CONFLICT'
    );
  }
  if (counts.childTopicsCount > 0) {
    throw new AppError(
      `এই টপিকের অধীনে ${counts.childTopicsCount}টি সাবটপিক আছে। আগে সাবটপিকগুলো মুছে ফেলুন।`,
      409,
      'CONFLICT'
    );
  }
}

export class TaxonomyService {
  constructor(private readonly repository = new TaxonomyRepository()) {}

  async getTree(): Promise<TaxonomyTreeDto> {
    const cached = await cacheStore.get<TaxonomyTreeDto>(TAXONOMY_TREE_CACHE_KEY);
    if (cached) {
      return cached;
    }

    const tree = await this.repository.getFullTree();
    await cacheStore.set(TAXONOMY_TREE_CACHE_KEY, tree, TAXONOMY_TTL_SECONDS);
    return tree;
  }

  private async invalidateCache(): Promise<void> {
    await cacheStore.del(TAXONOMY_TREE_CACHE_KEY);
  }

  async createExam(accessToken: string, input: CreateExamInput): Promise<ExamDto> {
    const slug = input.slug?.trim() || buildSlug(input.name_en, input.name_bn, 'exam');
    const created = await this.repository.createExam(accessToken, { ...input, slug });
    await this.invalidateCache();
    return created;
  }

  async updateExam(accessToken: string, id: string, input: UpdateExamInput): Promise<ExamDto> {
    const updated = await this.repository.updateExam(accessToken, id, input);
    await this.invalidateCache();
    return updated;
  }

  async deleteExam(accessToken: string, id: string): Promise<void> {
    const counts = await this.repository.getExamDependencyCounts(accessToken, id);
    assertCanDeleteExam(counts);
    await this.repository.deleteExam(accessToken, id);
    await this.invalidateCache();
  }

  async createSubject(accessToken: string, input: CreateSubjectInput): Promise<SubjectDto> {
    const slug = input.slug?.trim() || buildSlug(input.name_en, input.name_bn, 'subject');
    const created = await this.repository.createSubject(accessToken, { ...input, slug });
    await this.invalidateCache();
    return created;
  }

  async updateSubject(
    accessToken: string,
    id: string,
    input: UpdateSubjectInput
  ): Promise<SubjectDto> {
    const updated = await this.repository.updateSubject(accessToken, id, input);
    await this.invalidateCache();
    return updated;
  }

  async reorderSubjects(accessToken: string, items: ReorderItemInput[]): Promise<void> {
    await this.repository.reorderSubjects(accessToken, items);
    await this.invalidateCache();
  }

  async deleteSubject(accessToken: string, id: string): Promise<void> {
    const counts = await this.repository.getSubjectDependencyCounts(accessToken, id);
    assertCanDeleteSubject(counts);
    await this.repository.deleteSubject(accessToken, id);
    await this.invalidateCache();
  }

  async createTopic(accessToken: string, input: CreateTopicInput): Promise<TopicDto> {
    const created = await this.repository.createTopic(accessToken, input);
    await this.invalidateCache();
    return created;
  }

  async updateTopic(accessToken: string, id: string, input: UpdateTopicInput): Promise<TopicDto> {
    const updated = await this.repository.updateTopic(accessToken, id, input);
    await this.invalidateCache();
    return updated;
  }

  async reorderTopics(accessToken: string, items: ReorderItemInput[]): Promise<void> {
    await this.repository.reorderTopics(accessToken, items);
    await this.invalidateCache();
  }

  async deleteTopic(accessToken: string, id: string): Promise<void> {
    const counts = await this.repository.getTopicDependencyCounts(accessToken, id);
    assertCanDeleteTopic(counts);
    await this.repository.deleteTopic(accessToken, id);
    await this.invalidateCache();
  }

  async upsertSyllabus(
    accessToken: string,
    input: UpsertSyllabusItemInput
  ): Promise<ExamSyllabusDto> {
    const saved = await this.repository.upsertSyllabus(accessToken, input);
    await this.invalidateCache();
    return saved;
  }

  async deleteSyllabus(accessToken: string, id: string): Promise<void> {
    await this.repository.deleteSyllabus(accessToken, id);
    await this.invalidateCache();
  }
}
