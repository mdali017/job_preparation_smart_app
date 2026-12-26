import { noSemanticIndex, type SemanticFinding, type SemanticSearch } from '../dedupe/index.js';
import {
  computeQuestionTextHash,
  normalizeQuestionSegment,
} from '../questions/index.js';
import { judgeDuplicate } from './duplicateRules.js';
import {
  fillAppearance,
  mergeAppearances,
  mergeSessions,
  paperAppearance,
  resolveExamTag,
} from './examLabels.js';
import type { ImportsRepository } from './imports.repository.js';
import { toBanglaDigits, type ExtractedQuestion, type PageExtraction } from './imports.schema.js';
import type {
  AppearanceDraft,
  ExtractionMethod,
  ImportDto,
  ImportPageDto,
  ImportStatus,
  TaxonomyLookup,
} from './imports.types.js';
import {
  findTopicByTitle,
  inReadingOrder,
  isNextPage,
  joinSplitQuestion,
  matchLooseAnswers,
} from './pageLinks.js';

/** Books print "১২" for 2012 and "৯৫" for 1995. */
export function expandYear(year: number | null): number | null {
  if (year === null) return null;
  const full = year < 41 ? 2000 + year : year < 100 ? 1900 + year : year;
  return full >= 1971 && full <= 2100 ? full : null;
}

/** Returns why a question cannot be stored, or null when it is complete. */
export function findQuestionProblem(question: ExtractedQuestion): string | null {
  if (question.continues_previous) {
    return 'পাতার শুরুতে আগের পাতার একটি প্রশ্নের বাকি অংশ আছে। আগের পাতা না থাকলে প্রশ্নটি হাতে যোগ করুন।';
  }
  const name = question.q_no === null ? 'নম্বরহীন একটি প্রশ্ন' : `প্রশ্ন ${toBanglaDigits(question.q_no)}`;
  const options = question.options.filter((o) => o.length > 0);
  if (options.length !== 4 || question.options.length !== 4) {
    return `${name}: ৪টি অপশন পাওয়া যায়নি, হাতে যোগ করুন।`;
  }
  if (new Set(options.map(normalizeQuestionSegment)).size !== 4) {
    return `${name}: দুটি অপশন একই রকম পড়া হয়েছে, হাতে যোগ করুন।`;
  }
  return null;
}

/** Drops the row id, so an exam taken over from another question is stored as a new row. */
function toDraft(row: AppearanceDraft): AppearanceDraft {
  const { exam_id, exam_edition_id, exam_key, source_label, year, question_number } = row;
  return { exam_id, exam_edition_id, exam_key, source_label, year, question_number };
}

/** Adds exams to a question that is already in the bank, counting each exam once. */
export async function addAppearances(
  repository: ImportsRepository,
  questionId: string,
  drafts: readonly AppearanceDraft[]
): Promise<void> {
  const existing = await repository.listAppearances([questionId]);
  const missing: AppearanceDraft[] = [];
  for (const draft of drafts) {
    const known = existing.find((row) => row.exam_key !== null && row.exam_key === draft.exam_key);
    if (!known) {
      missing.push(toDraft(draft));
      continue;
    }
    const filled = fillAppearance(known, draft);
    if (JSON.stringify(filled) !== JSON.stringify(known)) {
      await repository.updateAppearance(filled);
    }
  }
  await repository.insertAppearances(questionId, missing);
}

async function storeQuestion(
  repository: ImportsRepository,
  imp: ImportDto,
  page: ImportPageDto,
  question: ExtractedQuestion,
  taxonomy: TaxonomyLookup,
  semantic: SemanticSearch,
  finding: SemanticFinding | undefined
): Promise<void> {
  const fromPaper =
    imp.source_type === 'question_paper' ? paperAppearance(imp, taxonomy, question.q_no) : null;
  // Named by an editor in the upload form, against read by the AI from the page.
  const named = fromPaper ? [fromPaper] : [];
  const read = mergeSessions(
    question.exam_tags.map((tag) => ({ label: tag.label, year: expandYear(tag.year) }))
  ).map((tag) => resolveExamTag(tag, taxonomy));
  const appearances = mergeAppearances([...named, ...read]);

  // Same wording first; only then the same meaning in other words.
  const byWording = judgeDuplicate(question, await repository.findSimilar(question.question_text));
  const verdict = byWording.kind === 'new' && finding ? finding.verdict : byWording;
  const matchType = verdict === byWording && byWording.kind !== 'review' ? 'exact' : 'semantic';
  const similarityOf = (value: number) => Math.min(1, Number(value.toFixed(4)));
  const event = {
    source_page_no: page.page_no,
    source_q_no: question.q_no,
  };

  if (verdict.kind === 'link') {
    const { candidate } = verdict;
    const [stored] = await repository.getQuestions([candidate.id]);
    // Learners already see this question, so what the AI read waits for an editor.
    const isLive = stored !== undefined && stored.status !== 'draft';
    await addAppearances(repository, candidate.id, isLive ? named : appearances);
    const known = isLive
      ? new Set((await repository.listAppearances([candidate.id])).map((row) => row.exam_key))
      : null;
    const waiting = known ? mergeAppearances(read).filter((row) => !known.has(row.exam_key)) : [];
    if (!candidate.correct_option && question.correct_option) {
      // Option order can differ between sources, so translate the answer by its text.
      const answer = normalizeQuestionSegment(
        question.options['abcd'.indexOf(question.correct_option)] ?? ''
      );
      const index = candidate.options.findIndex((o) => normalizeQuestionSegment(o) === answer);
      const key = (['a', 'b', 'c', 'd'] as const)[index];
      if (key) await repository.setDraftAnswer(candidate.id, key);
    }
    await repository.insertEvent(imp.id, {
      ...event,
      question_id: candidate.id,
      candidate_question_id: candidate.id,
      match_type: matchType,
      similarity: matchType === 'exact' ? 1 : similarityOf(candidate.similarity),
      decision: 'same_question',
      proposed_appearances: waiting.length > 0 ? waiting : null,
    });
    return;
  }

  const topic =
    findTopicByTitle(
      taxonomy.topics.filter(
        (t) => !imp.default_subject_id || t.subject_id === imp.default_subject_id
      ),
      question.section_title
    ) ?? taxonomy.topics.find((t) => t.id === imp.default_topic_id);

  const questionId = await repository.insertDraftQuestion({
    question,
    options: question.options,
    text_hash: computeQuestionTextHash(question.question_text, question.options),
    subject_id: topic?.subject_id ?? imp.default_subject_id,
    topic_id: topic?.id ?? null,
    import_id: imp.id,
    page_no: page.page_no,
    needs_duplicate_review: verdict.kind !== 'new',
    conflict_with_question_id: verdict.kind === 'conflict' ? verdict.candidate.id : null,
    created_by: imp.uploaded_by,
  });
  await Promise.all([
    repository.insertAppearances(questionId, appearances),
    repository.writeAudit(questionId, imp.uploaded_by, 'import', {
      import_id: imp.id,
      page_no: page.page_no,
    }),
    verdict.kind === 'new'
      ? null
      : repository.insertEvent(imp.id, {
          ...event,
          question_id: questionId,
          candidate_question_id: verdict.candidate.id,
          match_type: matchType,
          similarity: similarityOf(verdict.candidate.similarity),
          decision: 'pending',
        }),
    finding ? semantic.remember(questionId, finding) : null,
  ]);
}

/** Stores questions split over two pages, once both pages have been read. */
async function storeSplitQuestions(
  repository: ImportsRepository,
  imp: ImportDto,
  pageNo: number,
  taxonomy: TaxonomyLookup,
  semantic: SemanticSearch
): Promise<void> {
  const pages = inReadingOrder(await repository.listPagesWithOutput(imp.id));
  for (const [index, page] of pages.entries()) {
    const previous = pages[index - 1];
    if (!previous || !isNextPage(previous, page)) continue;
    if (previous.page_no !== pageNo && page.page_no !== pageNo) continue;

    const tail = previous.raw_output?.questions.at(-1);
    const head = page.raw_output?.questions[0];
    const joined = joinSplitQuestion(tail, head);
    if (!tail || !head || !joined || findQuestionProblem(joined)) continue;

    // Reading only the second page again must not store the question twice.
    const stem = normalizeQuestionSegment(joined.question_text);
    const [stored, events] = await Promise.all([
      repository.listImportQuestions(imp.id),
      repository.listEvents(imp.id),
    ]);
    const known =
      stored.some(
        (q) =>
          q.source_page_no === previous.page_no &&
          normalizeQuestionSegment(q.question_text) === stem
      ) ||
      events.some(
        (e) =>
          joined.q_no !== null &&
          e.source_page_no === previous.page_no &&
          e.source_q_no === joined.q_no
      );
    if (!known) {
      const [finding] = await semantic.lookup([joined]);
      await storeQuestion(repository, imp, previous, joined, taxonomy, semantic, finding);
    }
    const parts = [
      { page: previous, problem: findQuestionProblem(tail) },
      { page, problem: findQuestionProblem(head) },
    ];
    for (const part of parts) {
      await repository.savePageIssues(
        part.page.id,
        part.page.issues.filter((issue) => issue !== part.problem)
      );
    }
  }
}

/** Stores what was read from one page. Everything lands as a draft for an editor. */
export async function storePageExtraction(
  repository: ImportsRepository,
  imp: ImportDto,
  page: ImportPageDto,
  extraction: PageExtraction,
  method: ExtractionMethod,
  semantic: SemanticSearch = noSemanticIndex
): Promise<void> {
  const taxonomy = await repository.loadTaxonomy();
  await repository.clearPageDrafts(imp.id, page.page_no);

  const subjectTopics = taxonomy.topics.filter(
    (t) => !imp.default_subject_id || t.subject_id === imp.default_subject_id
  );
  await repository.insertSections(
    extraction.sections.map((section, index) => ({
      import_id: imp.id,
      page_no: page.page_no,
      order_no: index + 1,
      title_bn: section.title_bn,
      title_en: section.title_en,
      importance: section.importance,
      summary: section.summary,
      blocks: section.blocks,
      topic_id:
        (findTopicByTitle(subjectTopics, section.title_bn) ??
          findTopicByTitle(subjectTopics, section.title_en))?.id ?? imp.default_topic_id,
    }))
  );

  const issues = extraction.questions.flatMap((q) => findQuestionProblem(q) ?? []);
  const complete = extraction.questions.filter((q) => findQuestionProblem(q) === null);
  const findings = await semantic.lookup(complete);
  // One at a time: a later question on the page may repeat an earlier one.
  for (const [index, question] of complete.entries()) {
    await storeQuestion(repository, imp, page, question, taxonomy, semantic, findings[index]);
  }

  await repository.savePageResult(page.id, {
    extraction,
    method,
    issues,
    loose_answers: extraction.loose_answers,
  });
  await storeSplitQuestions(repository, imp, page.page_no, taxonomy, semantic);
  await refreshImport(repository, imp.id);
}

/** Shares answers between pages and recounts progress. Safe to run any number of times. */
export async function refreshImport(repository: ImportsRepository, importId: string): Promise<void> {
  const [pages, questions, sections, events] = await Promise.all([
    repository.listPages(importId),
    repository.listImportQuestions(importId),
    repository.listSections(importId),
    repository.listEvents(importId),
  ]);

  for (const match of matchLooseAnswers(pages, questions)) {
    await repository.setDraftAnswer(match.id, match.option);
  }

  const done = pages.filter((p) => p.status === 'done').length;
  const failed = pages.filter((p) => p.status === 'failed').length;
  const finished = done + failed === pages.length;
  const reviewed =
    [...questions, ...sections].every((row) => row.status !== 'draft') &&
    events.every((event) => !event.proposed_appearances);
  const finalStatus: ImportStatus = done === 0 ? 'failed' : reviewed ? 'done' : 'review';
  await repository.updateImport(importId, {
    done_pages: done,
    failed_pages: failed,
    ...(finished ? { status: finalStatus, paused_until: null, error_message: null } : {}),
  });
}
