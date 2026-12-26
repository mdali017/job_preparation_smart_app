import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../../core/errors/AppError.js';
import { databaseError } from '../../core/errors/databaseError.js';
import type { NoteBlock } from '../articles/index.js';
import type { OptionKey } from '../questions/index.js';
import type { CreateImportInput, ExtractedQuestion, PageExtraction } from './imports.schema.js';
import type { PageImage } from './pageImage.js';
import type {
  AppearanceDraft,
  AppearanceRow,
  DedupeEventDto,
  ExtractionMethod,
  ImportDto,
  ImportPageDto,
  ImportPageWithOutput,
  ImportQuestionDto,
  ImportStatus,
  LooseAnswer,
  NoteSectionDto,
  TaxonomyLookup,
} from './imports.types.js';

const IMPORT_COLUMNS =
  'id, source_type, title, exam_id, exam_edition_id, edition_number, year, default_subject_id, default_topic_id, status, total_pages, done_pages, failed_pages, paused_until, error_message, token_usage, uploaded_by, created_at';
const PAGE_COLUMNS =
  'id, import_id, page_no, image_path, original_name, page_type, status, extraction_method, printed_page_no, loose_answers, issues, error_message, retry_count';
const QUESTION_COLUMNS =
  'id, subject_id, topic_id, question_text, options, correct_option, explanation, status, answer_verified, confidence, needs_duplicate_review, conflict_with_question_id, source_page_no, source_q_no';
const APPEARANCE_COLUMNS =
  'id, question_id, exam_id, exam_edition_id, exam_key, source_label, year, question_number';
const SECTION_COLUMNS =
  'id, import_id, page_no, order_no, title_bn, title_en, importance, summary, blocks, topic_id, status';
const EVENT_COLUMNS =
  'id, question_id, candidate_question_id, match_type, similarity, decision, source_page_no, source_q_no, proposed_appearances';

const BUCKET = 'papers';
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

function check(error: PostgrestError | null): void {
  if (error) throw databaseError(error);
}

/**
 * Takes its client from the caller: the signed-in editor's client (RLS applies) for
 * requests, or the service-role client for the background worker.
 */
export class ImportsRepository {
  constructor(private readonly db: SupabaseClient) {}

  // Imports --------------------------------------------------------------------
  async createImport(
    input: CreateImportInput,
    editionId: string | null,
    userId: string
  ): Promise<ImportDto> {
    const { data, error } = await this.db
      .from('imports')
      .insert({
        id: input.id,
        source_type: input.source_type,
        title: input.title,
        exam_id: input.exam_id,
        exam_edition_id: editionId,
        edition_number: input.edition_number,
        year: input.year,
        total_marks: input.total_marks,
        default_subject_id: input.default_subject_id,
        default_topic_id: input.default_topic_id,
        status: 'uploaded',
        total_pages: input.pages.length,
        source_files: input.pages.map((p) => p.original_name),
        uploaded_by: userId,
      })
      .select(IMPORT_COLUMNS)
      .single();
    check(error);

    const { error: pagesError } = await this.db.from('import_pages').insert(
      input.pages.map((page, index) => ({
        import_id: input.id,
        page_no: index + 1,
        image_path: page.image_path,
        original_name: page.original_name,
      }))
    );
    if (pagesError) {
      await this.db.from('imports').delete().eq('id', input.id);
      check(pagesError);
    }
    return data as ImportDto;
  }

  async listImports(
    limit: number,
    cursor: { createdAt: string; id: string } | null
  ): Promise<{ items: ImportDto[]; nextCursor: { createdAt: string; id: string } | null }> {
    let query = this.db
      .from('imports')
      .select(IMPORT_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1);
    if (cursor) {
      query = query.or(
        `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
      );
    }
    const { data, error } = await query;
    check(error);
    const rows = (data ?? []) as ImportDto[];
    const items = rows.slice(0, limit);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: rows.length > limit && last ? { createdAt: last.created_at, id: last.id } : null,
    };
  }

  async getImport(id: string): Promise<ImportDto> {
    const { data, error } = await this.db
      .from('imports')
      .select(IMPORT_COLUMNS)
      .eq('id', id)
      .maybeSingle();
    check(error);
    if (!data) throw new AppError('ইমপোর্টটি পাওয়া যায়নি', 404, 'NOT_FOUND');
    return data as ImportDto;
  }

  async listResumable(now: Date): Promise<string[]> {
    const { data, error } = await this.db
      .from('imports')
      .select('id')
      .eq('status', 'processing')
      .or(`paused_until.is.null,paused_until.lte.${now.toISOString()}`)
      .limit(50);
    check(error);
    return (data ?? []).map((row) => row.id as string);
  }

  async updateImport(
    id: string,
    values: Partial<{
      status: ImportStatus;
      paused_until: string | null;
      error_message: string | null;
      done_pages: number;
      failed_pages: number;
      token_usage: { input: number; output: number };
    }>
  ): Promise<void> {
    const { error } = await this.db.from('imports').update(values).eq('id', id);
    check(error);
  }

  // Pages ----------------------------------------------------------------------
  async listPages(importId: string): Promise<ImportPageDto[]> {
    const { data, error } = await this.db
      .from('import_pages')
      .select(PAGE_COLUMNS)
      .eq('import_id', importId)
      .order('page_no', { ascending: true });
    check(error);
    return (data ?? []) as ImportPageDto[];
  }

  async listPagesWithOutput(importId: string): Promise<ImportPageWithOutput[]> {
    const { data, error } = await this.db
      .from('import_pages')
      .select(`${PAGE_COLUMNS}, raw_output`)
      .eq('import_id', importId)
      .order('page_no', { ascending: true });
    check(error);
    return (data ?? []) as unknown as ImportPageWithOutput[];
  }

  async setPageStatus(
    pageId: string,
    values: {
      status: ImportPageDto['status'];
      error_message?: string | null;
      retry_count?: number;
    }
  ): Promise<void> {
    const { error } = await this.db.from('import_pages').update(values).eq('id', pageId);
    check(error);
  }

  async savePageIssues(pageId: string, issues: string[]): Promise<void> {
    const { error } = await this.db.from('import_pages').update({ issues }).eq('id', pageId);
    check(error);
  }

  /** After a server restart nothing is running, so half-done pages go back in line. */
  async resetInterruptedPages(): Promise<void> {
    const { error } = await this.db
      .from('import_pages')
      .update({ status: 'pending' })
      .eq('status', 'processing');
    check(error);
  }

  async savePageResult(
    pageId: string,
    result: {
      extraction: PageExtraction;
      method: ExtractionMethod;
      issues: string[];
      loose_answers: LooseAnswer[];
    }
  ): Promise<void> {
    const { error } = await this.db
      .from('import_pages')
      .update({
        status: 'done',
        error_message: null,
        raw_output: result.extraction,
        page_type: result.extraction.page_type,
        printed_page_no: result.extraction.printed_page_no,
        extraction_method: result.method,
        loose_answers: result.loose_answers,
        issues: result.issues,
      })
      .eq('id', pageId);
    check(error);
  }

  /** Removes this page's unreviewed output so it can be extracted again. */
  async clearPageDrafts(importId: string, pageNo: number): Promise<void> {
    const questions = await this.db
      .from('questions')
      .delete()
      .eq('source_import_id', importId)
      .eq('source_page_no', pageNo)
      .eq('status', 'draft');
    check(questions.error);
    const sections = await this.db
      .from('import_note_sections')
      .delete()
      .eq('import_id', importId)
      .eq('page_no', pageNo)
      .eq('status', 'draft');
    check(sections.error);
    const events = await this.db
      .from('import_dedupe_events')
      .delete()
      .eq('import_id', importId)
      .eq('source_page_no', pageNo);
    check(events.error);
  }

  // Storage --------------------------------------------------------------------
  async downloadImage(path: string): Promise<PageImage> {
    const { data, error } = await this.db.storage.from(BUCKET).download(path);
    if (error || !data) {
      throw new AppError('পাতার ছবিটি স্টোরেজে পাওয়া যায়নি', 404, 'NOT_FOUND');
    }
    const bytes = Buffer.from(await data.arrayBuffer());
    // By content: a file name proves nothing about what is inside.
    const mimeType = bytes.subarray(0, 3).equals(JPEG_START)
      ? 'image/jpeg'
      : bytes.subarray(0, 4).equals(PNG_START)
        ? 'image/png'
        : null;
    if (!mimeType) throw new AppError('ফাইলটি JPG বা PNG ছবি নয়', 400, 'BAD_REQUEST');
    return { base64: bytes.toString('base64'), mimeType };
  }

  /** The review screen shows the same upright photo the AI has read. */
  async replaceImage(path: string, image: PageImage): Promise<void> {
    const { error } = await this.db.storage
      .from(BUCKET)
      .upload(path, Buffer.from(image.base64, 'base64'), {
        contentType: image.mimeType,
        upsert: true,
      });
    if (error) throw new AppError('ঘোরানো ছবিটি রাখা যায়নি', 400, 'BAD_REQUEST');
  }

  async listStoredFiles(importId: string): Promise<Set<string>> {
    const { data, error } = await this.db.storage
      .from(BUCKET)
      .list(`imports/${importId}`, { limit: 200 });
    if (error) throw databaseError(error);
    return new Set((data ?? []).map((file) => `imports/${importId}/${file.name}`));
  }

  async signImageUrls(paths: string[]): Promise<Map<string, string>> {
    if (paths.length === 0) return new Map();
    const { data, error } = await this.db.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
    if (error) throw databaseError(error);
    return new Map(
      (data ?? []).flatMap((row) => (row.path && row.signedUrl ? [[row.path, row.signedUrl]] : []))
    );
  }

  // Taxonomy -------------------------------------------------------------------
  async loadTaxonomy(): Promise<TaxonomyLookup> {
    const [exams, editions, topics] = await Promise.all([
      this.db.from('exams').select('id, slug, name_bn, name_en'),
      this.db.from('exam_editions').select('id, exam_id, edition_number, year'),
      this.db.from('topics').select('id, subject_id, name_bn, name_en'),
    ]);
    check(exams.error ?? editions.error ?? topics.error);
    return {
      exams: (exams.data ?? []) as TaxonomyLookup['exams'],
      editions: (editions.data ?? []) as TaxonomyLookup['editions'],
      topics: (topics.data ?? []) as TaxonomyLookup['topics'],
    };
  }

  async createEdition(input: {
    exam_id: string;
    edition_number: number;
    name_bn: string;
    year: number | null;
  }): Promise<string> {
    const { data, error } = await this.db
      .from('exam_editions')
      .insert(input)
      .select('id')
      .single();
    check(error);
    return (data as { id: string }).id;
  }

  // Questions ------------------------------------------------------------------
  async findSimilar(
    questionText: string
  ): Promise<Array<ImportQuestionDto & { similarity: number }>> {
    const { data, error } = await this.db.rpc('find_similar_questions_by_text', {
      p_question_text: questionText,
    });
    check(error);
    const hits = (data ?? []) as Array<{ id: string; similarity: number }>;
    if (hits.length === 0) return [];
    const rows = new Map((await this.getQuestions(hits.map((h) => h.id))).map((q) => [q.id, q]));
    return hits.flatMap((hit) => {
      const row = rows.get(hit.id);
      return row ? [{ ...row, similarity: hit.similarity }] : [];
    });
  }

  async getQuestions(ids: readonly string[]): Promise<ImportQuestionDto[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.db
      .from('questions')
      .select(QUESTION_COLUMNS)
      .in('id', [...new Set(ids)]);
    check(error);
    return (data ?? []) as ImportQuestionDto[];
  }

  async listImportQuestions(importId: string): Promise<ImportQuestionDto[]> {
    const { data, error } = await this.db
      .from('questions')
      .select(QUESTION_COLUMNS)
      .eq('source_import_id', importId)
      .order('source_page_no', { ascending: true })
      .order('source_q_no', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(2000);
    check(error);
    return (data ?? []) as ImportQuestionDto[];
  }

  async insertDraftQuestion(input: {
    question: ExtractedQuestion;
    options: string[];
    text_hash: string;
    subject_id: string | null;
    topic_id: string | null;
    import_id: string;
    page_no: number;
    needs_duplicate_review: boolean;
    conflict_with_question_id: string | null;
    created_by: string | null;
  }): Promise<string> {
    const { question } = input;
    const { data, error } = await this.db
      .from('questions')
      .insert({
        subject_id: input.subject_id,
        topic_id: input.topic_id,
        passage: question.passage,
        question_text: question.question_text,
        options: input.options,
        correct_option: question.correct_option,
        explanation: question.explanation,
        explanation_source: 'imported',
        language: question.language,
        has_figure: question.has_figure,
        status: 'draft',
        answer_verified: false,
        text_hash: input.text_hash,
        source_import_id: input.import_id,
        source_page_no: input.page_no,
        source_q_no: question.q_no,
        confidence: question.confidence,
        needs_duplicate_review: input.needs_duplicate_review,
        conflict_with_question_id: input.conflict_with_question_id,
        created_by: input.created_by,
      })
      .select('id')
      .single();
    check(error);
    return (data as { id: string }).id;
  }

  async setDraftAnswer(questionId: string, option: OptionKey): Promise<void> {
    const { error } = await this.db
      .from('questions')
      .update({ correct_option: option })
      .eq('id', questionId)
      .is('correct_option', null)
      .eq('answer_verified', false);
    check(error);
  }

  async setDraftTopic(
    importId: string,
    pageNo: number,
    questionNumbers: number[],
    topic: { id: string; subject_id: string }
  ): Promise<void> {
    const { error } = await this.db
      .from('questions')
      .update({ topic_id: topic.id, subject_id: topic.subject_id })
      .eq('source_import_id', importId)
      .eq('source_page_no', pageNo)
      .in('source_q_no', questionNumbers)
      .is('topic_id', null);
    check(error);
  }

  async clearDuplicateFlag(questionId: string): Promise<void> {
    const { error } = await this.db
      .from('questions')
      .update({ needs_duplicate_review: false, conflict_with_question_id: null })
      .eq('id', questionId);
    check(error);
  }

  async deleteDraftQuestion(questionId: string): Promise<void> {
    const { error } = await this.db
      .from('questions')
      .delete()
      .eq('id', questionId)
      .eq('answer_verified', false);
    check(error);
  }

  async writeAudit(
    questionId: string,
    userId: string | null,
    action: string,
    changedFields: Record<string, unknown>
  ): Promise<void> {
    const { error } = await this.db.from('question_audit_log').insert({
      question_id: questionId,
      user_id: userId,
      action,
      changed_fields: changedFields,
    });
    check(error);
  }

  // Appearances ----------------------------------------------------------------
  async listAppearances(questionIds: readonly string[]): Promise<AppearanceRow[]> {
    if (questionIds.length === 0) return [];
    const { data, error } = await this.db
      .from('question_appearances')
      .select(APPEARANCE_COLUMNS)
      .in('question_id', [...new Set(questionIds)]);
    check(error);
    return (data ?? []) as AppearanceRow[];
  }

  async insertAppearances(questionId: string, rows: readonly AppearanceDraft[]): Promise<void> {
    if (rows.length === 0) return;
    const { error } = await this.db
      .from('question_appearances')
      .insert(rows.map((row) => ({ ...row, question_id: questionId })));
    check(error);
  }

  async updateAppearance(row: AppearanceRow): Promise<void> {
    const { error } = await this.db.from('question_appearances').update(row).eq('id', row.id);
    check(error);
  }

  // Duplicate events -----------------------------------------------------------
  async listEvents(importId: string): Promise<DedupeEventDto[]> {
    const { data, error } = await this.db
      .from('import_dedupe_events')
      .select(EVENT_COLUMNS)
      .eq('import_id', importId)
      .order('source_page_no', { ascending: true })
      .order('source_q_no', { ascending: true });
    check(error);
    return (data ?? []) as DedupeEventDto[];
  }

  async insertEvent(
    importId: string,
    event: Omit<DedupeEventDto, 'id' | 'proposed_appearances'> &
      Partial<Pick<DedupeEventDto, 'proposed_appearances'>>
  ): Promise<void> {
    const { error } = await this.db
      .from('import_dedupe_events')
      .insert({ ...event, import_id: importId });
    check(error);
  }

  async getProposedAppearances(
    importId: string,
    eventId: string
  ): Promise<{ question_id: string; appearances: AppearanceDraft[] } | null> {
    const { data, error } = await this.db
      .from('import_dedupe_events')
      .select('question_id, proposed_appearances')
      .eq('id', eventId)
      .eq('import_id', importId)
      .maybeSingle();
    check(error);
    if (!data?.proposed_appearances) return null;
    return {
      question_id: data.question_id as string,
      appearances: data.proposed_appearances as AppearanceDraft[],
    };
  }

  async clearProposedAppearances(eventId: string): Promise<void> {
    const { error } = await this.db
      .from('import_dedupe_events')
      .update({ proposed_appearances: null })
      .eq('id', eventId);
    check(error);
  }

  async decideEvents(
    importId: string,
    questionId: string,
    userId: string,
    decision: 'same_question' | 'different_question',
    keptQuestionId: string
  ): Promise<void> {
    const { error } = await this.db
      .from('import_dedupe_events')
      .update({
        decision,
        decided_by: userId,
        decided_at: new Date().toISOString(),
        question_id: keptQuestionId,
      })
      .eq('import_id', importId)
      .eq('question_id', questionId);
    check(error);
  }

  // Note sections --------------------------------------------------------------
  async insertSections(
    rows: Array<
      Omit<NoteSectionDto, 'id' | 'status' | 'blocks'> & { blocks: readonly NoteBlock[] }
    >
  ): Promise<void> {
    if (rows.length === 0) return;
    const { error } = await this.db.from('import_note_sections').insert(rows);
    check(error);
  }

  async listSections(importId: string): Promise<NoteSectionDto[]> {
    const { data, error } = await this.db
      .from('import_note_sections')
      .select(SECTION_COLUMNS)
      .eq('import_id', importId)
      .order('page_no', { ascending: true })
      .order('order_no', { ascending: true });
    check(error);
    return (data ?? []) as NoteSectionDto[];
  }

  /** Only a draft can change, so a section is never published twice. */
  async updateDraftSection(
    importId: string,
    sectionId: string,
    values: Partial<
      Pick<NoteSectionDto, 'title_bn' | 'summary' | 'importance' | 'topic_id' | 'blocks' | 'status'>
    > & { reviewed_by?: string; reviewed_at?: string }
  ): Promise<NoteSectionDto> {
    const { data, error } = await this.db
      .from('import_note_sections')
      .update(values)
      .eq('id', sectionId)
      .eq('import_id', importId)
      .eq('status', 'draft')
      .select(SECTION_COLUMNS)
      .maybeSingle();
    check(error);
    if (!data) {
      throw new AppError('নোটটি পাওয়া যায়নি বা আগেই রিভিউ হয়ে গেছে', 409, 'CONFLICT');
    }
    return data as NoteSectionDto;
  }

  async reopenSection(sectionId: string): Promise<void> {
    const { error } = await this.db
      .from('import_note_sections')
      .update({ status: 'draft', reviewed_by: null, reviewed_at: null })
      .eq('id', sectionId);
    check(error);
  }
}
