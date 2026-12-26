import { isGeminiConfigured } from '../../core/ai/geminiClient.js';
import { env } from '../../core/config/env.js';
import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { ArticlesService, assertPublishable } from '../articles/index.js';
import { createSemanticSearch } from '../dedupe/index.js';
import { QuestionsService } from '../questions/index.js';
import { buildExtractionPrompt } from './extractionPrompt.js';
import { importRunner, type ImportRunner } from './importRunner.js';
import { ImportsRepository } from './imports.repository.js';
import {
  toBanglaDigits,
  type ApproveSectionInput,
  type CreateImportInput,
  type ReviewQuestionInput,
  type ReviewSectionInput,
} from './imports.schema.js';
import type {
  ImportDetailDto,
  ImportDto,
  ImportPageDto,
  ImportQuestionDto,
  NoteSectionDto,
} from './imports.types.js';
import { addAppearances, refreshImport, storePageExtraction } from './pageProcessor.js';
import { questionsOfSection } from './pageLinks.js';
import { parseExtraction } from './parseExtraction.js';

/** Why a question cannot go live yet, or null when it can. */
export function findPublishBlocker(
  question: Pick<
    ImportQuestionDto,
    'subject_id' | 'topic_id' | 'correct_option' | 'needs_duplicate_review'
  >
): string | null {
  if (question.needs_duplicate_review) {
    return 'আগে ঠিক করুন এটি পুরোনো প্রশ্নের সাথে একই কি না।';
  }
  if (!question.correct_option) return 'সঠিক উত্তর নির্বাচন করুন।';
  if (!question.subject_id || !question.topic_id) return 'বিষয় ও টপিক নির্বাচন করুন।';
  return null;
}

export class ImportsService {
  constructor(
    private readonly questions = new QuestionsService(),
    private readonly articles = new ArticlesService(),
    private readonly runner: Pick<ImportRunner, 'start'> = importRunner,
    private readonly repositoryFor = (accessToken: string) =>
      new ImportsRepository(createUserSupabaseClient(accessToken)),
    private readonly semanticFor = (accessToken: string) =>
      createSemanticSearch(createUserSupabaseClient(accessToken))
  ) {}

  getSetup() {
    return {
      gemini_configured: isGeminiConfigured(),
      gemini_model: env.GEMINI_MODEL,
      prompts: {
        book_page: buildExtractionPrompt('book_page'),
        question_paper: buildExtractionPrompt('question_paper'),
      },
    };
  }

  async create(actor: Actor, input: CreateImportInput): Promise<ImportDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const stored = await repository.listStoredFiles(input.id);
    if (input.pages.some((page) => !stored.has(page.image_path))) {
      throw new AppError('সব ছবি আপলোড হয়নি। আবার চেষ্টা করুন।', 400, 'BAD_REQUEST');
    }
    const editionId = await this.findOrCreateEdition(repository, input);
    return repository.createImport(input, editionId, actor.userId);
  }

  private async findOrCreateEdition(
    repository: ImportsRepository,
    input: CreateImportInput
  ): Promise<string | null> {
    if (input.source_type !== 'question_paper' || !input.exam_id || !input.edition_number) {
      return null;
    }
    const taxonomy = await repository.loadTaxonomy();
    const exam = taxonomy.exams.find((e) => e.id === input.exam_id);
    if (!exam) throw new AppError('পরীক্ষাটি পাওয়া যায়নি', 404, 'NOT_FOUND');

    const known = taxonomy.editions.find(
      (e) => e.exam_id === exam.id && e.edition_number === input.edition_number
    );
    return (
      known?.id ??
      repository.createEdition({
        exam_id: exam.id,
        edition_number: input.edition_number,
        // "বিসিএস (BCS)" → "২৪তম বিসিএস"
        name_bn: `${toBanglaDigits(input.edition_number)}তম ${exam.name_bn.replace(/\s*\(.*\)$/, '')}`,
        year: input.year,
      })
    );
  }

  list(
    actor: Actor,
    query: { limit: number; cursorCreatedAt?: string | undefined; cursorId?: string | undefined }
  ) {
    const cursor =
      query.cursorCreatedAt && query.cursorId
        ? { createdAt: query.cursorCreatedAt, id: query.cursorId }
        : null;
    return this.repositoryFor(actor.accessToken).listImports(query.limit, cursor);
  }

  async getDetail(actor: Actor, importId: string): Promise<ImportDetailDto> {
    const repository = this.repositoryFor(actor.accessToken);
    const imp = await repository.getImport(importId);
    const [pages, sections, questions, events] = await Promise.all([
      repository.listPages(importId),
      repository.listSections(importId),
      repository.listImportQuestions(importId),
      repository.listEvents(importId),
    ]);

    const own = new Set(questions.map((q) => q.id));
    const otherIds = events
      .flatMap((e) => [e.question_id, e.candidate_question_id])
      .filter((id): id is string => id !== null && !own.has(id));
    const [urls, matched, appearances] = await Promise.all([
      repository.signImageUrls(pages.map((p) => p.image_path)),
      repository.getQuestions(otherIds),
      repository.listAppearances([...own, ...otherIds]),
    ]);

    return {
      import: imp,
      pages: pages.map((p) => ({ ...p, image_url: urls.get(p.image_path) ?? null })),
      sections,
      questions,
      appearances,
      dedupe_events: events,
      matched_questions: matched,
    };
  }

  /** Queues every unread page for Gemini; `pageNo` also re-reads one finished page. */
  async process(actor: Actor, importId: string, pageNo?: number): Promise<void> {
    if (!isGeminiConfigured()) {
      throw new AppError(
        'জেমিনি API key দেওয়া নেই। backend/.env ফাইলে GEMINI_API_KEY বসান, অথবা কপি-পেস্ট ব্যবহার করুন।',
        503,
        'SERVICE_UNAVAILABLE'
      );
    }
    const repository = this.repositoryFor(actor.accessToken);
    const pages = await repository.listPages(importId);
    const again = pages.filter(
      (p) => p.status === 'failed' || (p.page_no === pageNo && p.status === 'done')
    );
    for (const page of again) {
      await repository.setPageStatus(page.id, {
        status: 'pending',
        error_message: null,
        retry_count: 0,
      });
    }
    if (again.length === 0 && pages.every((p) => p.status === 'done')) {
      throw new AppError('পড়ার মতো কোনো পাতা বাকি নেই।', 409, 'CONFLICT');
    }
    await repository.updateImport(importId, {
      status: 'processing',
      paused_until: null,
      error_message: null,
    });
    this.runner.start(importId);
  }

  async paste(actor: Actor, importId: string, pageNo: number, text: string): Promise<void> {
    const extraction = parseExtraction(text);
    const repository = this.repositoryFor(actor.accessToken);
    const imp = await repository.getImport(importId);
    const page = await this.findPage(repository, importId, pageNo);
    if (page.status === 'processing') {
      throw new AppError('জেমিনি এখন এই পাতাটি পড়ছে। একটু পরে চেষ্টা করুন।', 409, 'CONFLICT');
    }
    const semantic = this.semanticFor(actor.accessToken);
    await storePageExtraction(repository, imp, page, extraction, 'paste', semantic);
  }

  private async findPage(
    repository: ImportsRepository,
    importId: string,
    pageNo: number
  ): Promise<ImportPageDto> {
    const page = (await repository.listPages(importId)).find((p) => p.page_no === pageNo);
    if (!page) throw new AppError('পাতাটি পাওয়া যায়নি', 404, 'NOT_FOUND');
    return page;
  }

  private async findImportQuestion(
    repository: ImportsRepository,
    importId: string,
    questionId: string
  ): Promise<ImportQuestionDto> {
    const question = (await repository.listImportQuestions(importId)).find(
      (q) => q.id === questionId
    );
    if (!question) throw new AppError('প্রশ্নটি এই ইমপোর্টে নেই', 404, 'NOT_FOUND');
    return question;
  }

  async reviewQuestion(
    actor: Actor,
    importId: string,
    questionId: string,
    input: ReviewQuestionInput
  ): Promise<void> {
    const repository = this.repositoryFor(actor.accessToken);
    const current = await this.findImportQuestion(repository, importId, questionId);
    if (input.action === 'publish') {
      const blocker = findPublishBlocker({ ...current, ...input });
      if (blocker) throw new AppError(blocker, 400, 'BAD_REQUEST');
    }

    const { question } = await this.questions.getDetail(actor.accessToken, questionId);
    const statusAfter = {
      save: question.status,
      publish: 'published',
      archive: 'archived',
    } as const;
    await this.questions.update(actor.accessToken, actor.userId, questionId, {
      passage: question.passage,
      explanation_source: question.explanation_source,
      difficulty: question.difficulty,
      language: question.language,
      subject_id: input.subject_id,
      topic_id: input.topic_id,
      question_text: input.question_text,
      options: input.options,
      correct_option: input.correct_option,
      explanation: input.explanation,
      status: statusAfter[input.action],
      answer_verified: input.action === 'publish' ? true : question.answer_verified,
    });
    await refreshImport(repository, importId);
  }

  /** Publishes the listed drafts an editor has checked; anything incomplete stays a draft. */
  async publishMany(
    actor: Actor,
    importId: string,
    questionIds: readonly string[]
  ): Promise<{ published: number; skipped: number }> {
    const repository = this.repositoryFor(actor.accessToken);
    const wanted = new Set(questionIds);
    const ready = (await repository.listImportQuestions(importId)).filter(
      (q) => wanted.has(q.id) && q.status === 'draft' && findPublishBlocker(q) === null
    );
    for (const row of ready) {
      const { question } = await this.questions.getDetail(actor.accessToken, row.id);
      await this.questions.update(actor.accessToken, actor.userId, row.id, {
        ...question,
        status: 'published',
        answer_verified: true,
      });
    }
    await refreshImport(repository, importId);
    return { published: ready.length, skipped: wanted.size - ready.length };
  }

  /** Adds the exam names the AI read to a published question, or drops them. */
  async decideExamNames(
    actor: Actor,
    importId: string,
    eventId: string,
    accept: boolean
  ): Promise<void> {
    const repository = this.repositoryFor(actor.accessToken);
    const waiting = await repository.getProposedAppearances(importId, eventId);
    if (!waiting) throw new AppError('এই নামগুলোর সিদ্ধান্ত আগেই নেওয়া হয়েছে', 409, 'CONFLICT');
    if (accept) {
      await addAppearances(repository, waiting.question_id, waiting.appearances);
      await repository.writeAudit(waiting.question_id, actor.userId, 'add_exams', {
        import_id: importId,
        exams: waiting.appearances.map((row) => row.source_label),
      });
    }
    // Last, so that names are never lost halfway; adding them twice changes nothing.
    await repository.clearProposedAppearances(eventId);
    await refreshImport(repository, importId);
  }

  async decideDuplicate(
    actor: Actor,
    importId: string,
    questionId: string,
    decision: 'same_question' | 'different_question'
  ): Promise<void> {
    const repository = this.repositoryFor(actor.accessToken);
    const question = await this.findImportQuestion(repository, importId, questionId);
    const event = (await repository.listEvents(importId)).find(
      (e) => e.question_id === question.id && e.decision === 'pending'
    );
    if (!event) throw new AppError('এই প্রশ্নের সিদ্ধান্ত আগেই নেওয়া হয়েছে', 409, 'CONFLICT');

    const keptId = event.candidate_question_id;
    if (decision === 'same_question' && keptId) {
      await addAppearances(repository, keptId, await repository.listAppearances([question.id]));
      // Moved off the draft first: deleting the draft would delete its events too.
      await repository.decideEvents(importId, question.id, actor.userId, decision, keptId);
      await repository.deleteDraftQuestion(question.id);
      await repository.writeAudit(keptId, actor.userId, 'merge_duplicate', {
        import_id: importId,
        merged_text: question.question_text,
      });
    } else {
      await repository.clearDuplicateFlag(question.id);
      await repository.decideEvents(
        importId,
        question.id,
        actor.userId,
        'different_question',
        question.id
      );
    }
    await refreshImport(repository, importId);
  }

  async saveSection(
    actor: Actor,
    importId: string,
    sectionId: string,
    input: ReviewSectionInput
  ): Promise<NoteSectionDto> {
    return this.repositoryFor(actor.accessToken).updateDraftSection(importId, sectionId, input);
  }

  async approveSection(
    actor: Actor,
    importId: string,
    sectionId: string,
    { existing_note, ...input }: ApproveSectionInput
  ): Promise<void> {
    if (!input.topic_id) throw new AppError('নোটের টপিক নির্বাচন করুন।', 400, 'BAD_REQUEST');
    assertPublishable(input.blocks);
    const repository = this.repositoryFor(actor.accessToken);
    const section = await repository.updateDraftSection(importId, sectionId, {
      ...input,
      status: 'approved',
      reviewed_by: actor.userId,
      reviewed_at: new Date().toISOString(),
    });
    try {
      await this.articles.publishSection(
        actor,
        {
          topic_id: input.topic_id,
          title: input.title_bn,
          summary: input.summary,
          importance: input.importance,
          blocks: input.blocks,
        },
        existing_note
      );
    } catch (error) {
      await repository.reopenSection(section.id);
      throw error;
    }
    await this.shareTopicWithQuestions(repository, importId, section, input.topic_id);
    await refreshImport(repository, importId);
  }

  /** The questions printed under this heading get the same topic, unless one is already set. */
  private async shareTopicWithQuestions(
    repository: ImportsRepository,
    importId: string,
    section: NoteSectionDto,
    topicId: string
  ): Promise<void> {
    const [pages, taxonomy] = await Promise.all([
      repository.listPagesWithOutput(importId),
      repository.loadTaxonomy(),
    ]);
    const topic = taxonomy.topics.find((t) => t.id === topicId);
    // The editor may have renamed the note, so match on the heading as it was printed.
    const printedTitle = pages.find((p) => p.page_no === section.page_no)?.raw_output?.sections[
      section.order_no - 1
    ]?.title_bn;
    if (!topic || !printedTitle) return;

    const byPage = new Map<number, number[]>();
    for (const { page_no, q_no } of questionsOfSection(pages, printedTitle)) {
      byPage.set(page_no, [...(byPage.get(page_no) ?? []), q_no]);
    }
    for (const [pageNo, numbers] of byPage) {
      await repository.setDraftTopic(importId, pageNo, numbers, topic);
    }
  }

  async rejectSection(actor: Actor, importId: string, sectionId: string): Promise<void> {
    const repository = this.repositoryFor(actor.accessToken);
    await repository.updateDraftSection(importId, sectionId, {
      status: 'rejected',
      reviewed_by: actor.userId,
      reviewed_at: new Date().toISOString(),
    });
    await refreshImport(repository, importId);
  }
}
