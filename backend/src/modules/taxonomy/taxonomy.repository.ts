import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../../core/config/env.js';
import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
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

const EXAM_COLUMNS =
  'id, slug, name_bn, name_en, description_bn, sort_order, is_active, created_at, updated_at';
const SUBJECT_COLUMNS = 'id, slug, name_bn, name_en, sort_order, created_at, updated_at';
const TOPIC_COLUMNS = 'id, subject_id, parent_id, name_bn, name_en, sort_order, created_at, updated_at';
const SYLLABUS_COLUMNS =
  'id, exam_id, subject_id, question_count, marks, sort_order, created_at, updated_at';

function getPublicAnonClient() {
  if (!isSupabaseConfigured()) {
    throw new AppError('Supabase সংযোগ কনফিগার করা হয়নি', 503, 'SERVICE_UNAVAILABLE');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export class TaxonomyRepository {
  async getFullTree(): Promise<TaxonomyTreeDto> {
    const client = getPublicAnonClient();
    const [examsRes, subjectsRes, topicsRes, syllabiRes] = await Promise.all([
      client.from('exams').select(EXAM_COLUMNS).order('sort_order', { ascending: true }),
      client.from('subjects').select(SUBJECT_COLUMNS).order('sort_order', { ascending: true }),
      client.from('topics').select(TOPIC_COLUMNS).order('sort_order', { ascending: true }),
      client.from('exam_syllabi').select(SYLLABUS_COLUMNS).order('sort_order', { ascending: true }),
    ]);

    const firstError = examsRes.error || subjectsRes.error || topicsRes.error || syllabiRes.error;
    if (firstError) {
      throw new AppError(firstError.message, 500, 'INTERNAL_ERROR');
    }

    return {
      exams: (examsRes.data ?? []) as ExamDto[],
      subjects: (subjectsRes.data ?? []) as SubjectDto[],
      topics: (topicsRes.data ?? []) as TopicDto[],
      syllabi: (syllabiRes.data ?? []) as ExamSyllabusDto[],
    };
  }

  async createExam(accessToken: string, input: CreateExamInput & { slug: string }): Promise<ExamDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('exams')
      .insert(input)
      .select(EXAM_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'পরীক্ষা তৈরি করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as ExamDto;
  }

  async updateExam(accessToken: string, id: string, input: UpdateExamInput): Promise<ExamDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('exams')
      .update(input)
      .eq('id', id)
      .select(EXAM_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'পরীক্ষা আপডেট করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as ExamDto;
  }

  async getExamDependencyCounts(accessToken: string, examId: string): Promise<ExamDependencyCounts> {
    const client = createUserSupabaseClient(accessToken);
    const [appearancesRes, editionsRes] = await Promise.all([
      client
        .from('question_appearances')
        .select('id', { count: 'exact', head: true })
        .eq('exam_id', examId),
      client
        .from('exam_editions')
        .select('id', { count: 'exact', head: true })
        .eq('exam_id', examId),
    ]);

    return {
      questionAppearancesCount: appearancesRes.count ?? 0,
      editionsCount: editionsRes.count ?? 0,
    };
  }

  async deleteExam(accessToken: string, id: string): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    const { error } = await client.from('exams').delete().eq('id', id);
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }
  }

  async createSubject(
    accessToken: string,
    input: CreateSubjectInput & { slug: string }
  ): Promise<SubjectDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('subjects')
      .insert(input)
      .select(SUBJECT_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'সাবজেক্ট তৈরি করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as SubjectDto;
  }

  async updateSubject(accessToken: string, id: string, input: UpdateSubjectInput): Promise<SubjectDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('subjects')
      .update(input)
      .eq('id', id)
      .select(SUBJECT_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'সাবজেক্ট আপডেট করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as SubjectDto;
  }

  async getSubjectDependencyCounts(
    accessToken: string,
    subjectId: string
  ): Promise<SubjectDependencyCounts> {
    const client = createUserSupabaseClient(accessToken);
    const [questionsRes, topicsRes, syllabiRes] = await Promise.all([
      client
        .from('questions')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId),
      client
        .from('topics')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId),
      client
        .from('exam_syllabi')
        .select('id', { count: 'exact', head: true })
        .eq('subject_id', subjectId),
    ]);

    return {
      questionsCount: questionsRes.count ?? 0,
      topicsCount: topicsRes.count ?? 0,
      syllabiCount: syllabiRes.count ?? 0,
    };
  }

  async deleteSubject(accessToken: string, id: string): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    const { error } = await client.from('subjects').delete().eq('id', id);
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }
  }

  async createTopic(accessToken: string, input: CreateTopicInput): Promise<TopicDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('topics')
      .insert(input)
      .select(TOPIC_COLUMNS)
      .single();

    if (error?.code === '23505') {
      throw new AppError('এই নামের টপিক আগে থেকেই আছে।', 409, 'CONFLICT');
    }
    if (error || !data) {
      throw new AppError(error?.message ?? 'টপিক তৈরি করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as TopicDto;
  }

  async updateTopic(accessToken: string, id: string, input: UpdateTopicInput): Promise<TopicDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('topics')
      .update(input)
      .eq('id', id)
      .select(TOPIC_COLUMNS)
      .single();

    if (error?.code === '23505') {
      throw new AppError('এই নামের টপিক আগে থেকেই আছে।', 409, 'CONFLICT');
    }
    if (error || !data) {
      throw new AppError(error?.message ?? 'টপিক আপডেট করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as TopicDto;
  }

  async reorderTopics(accessToken: string, items: ReorderItemInput[]): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    await Promise.all(
      items.map(async (item) => {
        const { error } = await client
          .from('topics')
          .update({ sort_order: item.sort_order })
          .eq('id', item.id);
        if (error) {
          throw new AppError(error.message, 400, 'BAD_REQUEST');
        }
      })
    );
  }

  async reorderSubjects(accessToken: string, items: ReorderItemInput[]): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    await Promise.all(
      items.map(async (item) => {
        const { error } = await client
          .from('subjects')
          .update({ sort_order: item.sort_order })
          .eq('id', item.id);
        if (error) {
          throw new AppError(error.message, 400, 'BAD_REQUEST');
        }
      })
    );
  }

  async getTopicDependencyCounts(
    accessToken: string,
    topicId: string
  ): Promise<TopicDependencyCounts> {
    const client = createUserSupabaseClient(accessToken);
    const [questionsRes, childTopicsRes] = await Promise.all([
      client
        .from('questions')
        .select('id', { count: 'exact', head: true })
        .eq('topic_id', topicId),
      client
        .from('topics')
        .select('id', { count: 'exact', head: true })
        .eq('parent_id', topicId),
    ]);

    return {
      questionsCount: questionsRes.count ?? 0,
      childTopicsCount: childTopicsRes.count ?? 0,
    };
  }

  async deleteTopic(accessToken: string, id: string): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    const { error } = await client.from('topics').delete().eq('id', id);
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }
  }

  async upsertSyllabus(accessToken: string, input: UpsertSyllabusItemInput): Promise<ExamSyllabusDto> {
    const client = createUserSupabaseClient(accessToken);
    const { data, error } = await client
      .from('exam_syllabi')
      .upsert(input, { onConflict: 'exam_id,subject_id' })
      .select(SYLLABUS_COLUMNS)
      .single();

    if (error || !data) {
      throw new AppError(error?.message ?? 'সিলেবাস সংরক্ষণ করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as ExamSyllabusDto;
  }

  async deleteSyllabus(accessToken: string, id: string): Promise<void> {
    const client = createUserSupabaseClient(accessToken);
    const { error } = await client.from('exam_syllabi').delete().eq('id', id);
    if (error) {
      throw new AppError(error.message, 400, 'BAD_REQUEST');
    }
  }
}
