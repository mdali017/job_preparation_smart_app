import {
  computeQuestionTextHash,
  normalizeQuestionSegment,
} from '../questions/index.js';
import { judgeDuplicate } from './duplicateRules.js';
import { fillAppearance, mergeAppearances, paperAppearance, resolveExamTag } from './examLabels.js';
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
import { findTopicByTitle, matchLooseAnswers } from './pageLinks.js';

/** Books print "১২" for 2012 and "৯৫" for 1995. */
export function expandYear(year: number | null): number | null {
  if (year === null) return null;
  const full = year < 41 ? 2000 + year : year < 100 ? 1900 + year : year;
  return full >= 1971 && full <= 2100 ? full : null;
}

/** Returns why a question cannot be stored, or null when it is complete. */
export function findQuestionProblem(question: ExtractedQuestion): string | null {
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
  taxonomy: TaxonomyLookup
): Promise<void> {
  const fromPaper =
    imp.source_type === 'question_paper' ? paperAppearance(imp, taxonomy, question.q_no) : null;
  const appearances = mergeAppearances([
    ...(fromPaper ? [fromPaper] : []),
    ...question.exam_tags.map((tag) =>
      resolveExamTag({ label: tag.label, year: expandYear(tag.year) }, taxonomy)
    ),
  ]);

  const verdict = judgeDuplicate(question, await repository.findSimilar(question.question_text));
  const event = {
    source_page_no: page.page_no,
    source_q_no: question.q_no,
  };

  if (verdict.kind === 'link') {
    const { candidate } = verdict;
    await addAppearances(repository, candidate.id, appearances);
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
      match_type: 'exact',
      similarity: 1,
      decision: 'same_question',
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
          match_type: verdict.kind === 'conflict' ? 'exact' : 'semantic',
          similarity: Math.min(1, Number(verdict.candidate.similarity.toFixed(4))),
          decision: 'pending',
        }),
  ]);
}

/** Stores what was read from one page. Everything lands as a draft for an editor. */
export async function storePageExtraction(
  repository: ImportsRepository,
  imp: ImportDto,
  page: ImportPageDto,
  extraction: PageExtraction,
  method: ExtractionMethod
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

  const issues: string[] = [];
  // One at a time: a later question on the page may repeat an earlier one.
  for (const question of extraction.questions) {
    const problem = findQuestionProblem(question);
    if (problem) issues.push(problem);
    else await storeQuestion(repository, imp, page, question, taxonomy);
  }

  await repository.savePageResult(page.id, {
    extraction,
    method,
    issues,
    loose_answers: extraction.loose_answers,
  });
  await refreshImport(repository, imp.id);
}

/** Shares answers between pages and recounts progress. Safe to run any number of times. */
export async function refreshImport(repository: ImportsRepository, importId: string): Promise<void> {
  const [pages, questions, sections] = await Promise.all([
    repository.listPages(importId),
    repository.listImportQuestions(importId),
    repository.listSections(importId),
  ]);

  for (const match of matchLooseAnswers(pages, questions)) {
    await repository.setDraftAnswer(match.id, match.option);
  }

  const done = pages.filter((p) => p.status === 'done').length;
  const failed = pages.filter((p) => p.status === 'failed').length;
  const finished = done + failed === pages.length;
  const reviewed = [...questions, ...sections].every((row) => row.status !== 'draft');
  const finalStatus: ImportStatus = done === 0 ? 'failed' : reviewed ? 'done' : 'review';
  await repository.updateImport(importId, {
    done_pages: done,
    failed_pages: failed,
    ...(finished ? { status: finalStatus, paused_until: null, error_message: null } : {}),
  });
}
