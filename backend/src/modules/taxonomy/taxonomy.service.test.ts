import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../core/errors/AppError.js';
import { createExamSchema, createTopicSchema } from './taxonomy.schema.js';
import {
  TaxonomyService,
  assertCanDeleteExam,
  assertCanDeleteSubject,
  assertCanDeleteTopic,
} from './taxonomy.service.js';
import type { TaxonomyRepository } from './taxonomy.repository.js';

describe('taxonomy delete-blocking rules', () => {
  it('blocks deleting a topic when questions are attached', () => {
    expect(() =>
      assertCanDeleteTopic({ questionsCount: 3, childTopicsCount: 0 })
    ).toThrowError(AppError);

    expect(() =>
      assertCanDeleteTopic({ questionsCount: 3, childTopicsCount: 0 })
    ).toThrowError(/প্রশ্ন যুক্ত আছে/);
  });

  it('blocks deleting a topic when child subtopics exist', () => {
    expect(() =>
      assertCanDeleteTopic({ questionsCount: 0, childTopicsCount: 2 })
    ).toThrowError(/সাবটপিক আছে/);
  });

  it('blocks deleting a subject when questions, topics, or syllabi exist', () => {
    expect(() =>
      assertCanDeleteSubject({ questionsCount: 1, topicsCount: 0, syllabiCount: 0 })
    ).toThrowError(/প্রশ্ন যুক্ত আছে/);
    expect(() =>
      assertCanDeleteSubject({ questionsCount: 0, topicsCount: 2, syllabiCount: 0 })
    ).toThrowError(/টপিক আছে/);
    expect(() =>
      assertCanDeleteSubject({ questionsCount: 0, topicsCount: 0, syllabiCount: 1 })
    ).toThrowError(/সিলেবাসে যুক্ত আছে/);
  });

  it('blocks deleting an exam when question appearances or editions exist', () => {
    expect(() =>
      assertCanDeleteExam({ questionAppearancesCount: 4, editionsCount: 0 })
    ).toThrowError(/প্রশ্ন যুক্ত আছে/);
    expect(() =>
      assertCanDeleteExam({ questionAppearancesCount: 0, editionsCount: 2 })
    ).toThrowError(/সংস্করণ/);
  });

  it('allows deleting a topic with zero questions and zero subtopics via TaxonomyService', async () => {
    const deleteTopicMock = vi.fn().mockResolvedValue(undefined);
    const repoStub = {
      getTopicDependencyCounts: vi.fn().mockResolvedValue({
        questionsCount: 0,
        childTopicsCount: 0,
      }),
      deleteTopic: deleteTopicMock,
    } as unknown as TaxonomyRepository;

    const service = new TaxonomyService(repoStub);
    await service.deleteTopic('token', 'topic-1');

    expect(deleteTopicMock).toHaveBeenCalledWith('token', 'topic-1');
  });

  it('prevents calling repository.deleteTopic when questions are attached', async () => {
    const deleteTopicMock = vi.fn().mockResolvedValue(undefined);
    const repoStub = {
      getTopicDependencyCounts: vi.fn().mockResolvedValue({
        questionsCount: 5,
        childTopicsCount: 0,
      }),
      deleteTopic: deleteTopicMock,
    } as unknown as TaxonomyRepository;

    const service = new TaxonomyService(repoStub);
    await expect(service.deleteTopic('token', 'topic-1')).rejects.toThrowError(/প্রশ্ন যুক্ত আছে/);
    expect(deleteTopicMock).not.toHaveBeenCalled();
  });
});

describe('taxonomy schema validation', () => {
  it('requires name_bn and allows optional name_en', () => {
    expect(createExamSchema.safeParse({ name_bn: '', name_en: 'BPSC' }).success).toBe(false);
    expect(createExamSchema.safeParse({ name_bn: 'বিপিএসসি' }).success).toBe(true);
    expect(
      createTopicSchema.safeParse({
        subject_id: '20000000-0000-0000-0000-000000000001',
        name_bn: 'সন্ধি',
        name_en: '',
      }).success
    ).toBe(true);
  });
});
