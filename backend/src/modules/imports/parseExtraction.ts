import { AppError } from '../../core/errors/AppError.js';
import { readBoldMarks } from '../articles/index.js';
import { pageExtractionSchema, pageTurnSchema, type PageExtraction } from './imports.schema.js';
import type { Turn } from './pageImage.js';

/** The AI refused to read because the photo lies on its side or upside down. */
export class SidewaysPageError extends AppError {
  constructor(public readonly turn: Turn) {
    super('ছবিটি কাত বা উল্টো হয়ে আছে। সোজা করে আবার দিন।', 400, 'BAD_REQUEST');
  }
}

/** The complete JSON objects in a text, so that two answers in a row can still be read. */
function findJsonObjects(raw: string): object[] {
  const found: object[] = [];
  let start = -1;
  let depth = 0;
  let inString = false;
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i];
    if (inString) {
      if (char === '\\') i += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = depth > 0;
    } else if (char === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === '}' && depth > 0) {
      depth -= 1;
      if (depth > 0) continue;
      try {
        found.push(JSON.parse(raw.slice(start, i + 1)) as object);
      } catch {
        // Chat text in braces, or a broken object: neither is an answer.
      }
    }
  }
  return found;
}

/** Accepts bare JSON, a ```json fence, or JSON with chat text around it. */
export function parseExtraction(raw: string): PageExtraction {
  const objects = findJsonObjects(raw);
  // Sometimes the direction comes as an object of its own, before the page.
  const sideways = objects.find((object) => pageTurnSchema.parse(object).turn_needed !== 0);
  const [longest = null] = [...objects].sort(
    (a, b) => JSON.stringify(b).length - JSON.stringify(a).length
  );
  const json = sideways ?? longest;
  if (json === null) {
    throw new AppError(
      'AI-এর উত্তরটি সম্পূর্ণ নয় বা সঠিক JSON নয়। পুরো উত্তরটি আবার কপি করে পেস্ট করুন।',
      400,
      'BAD_REQUEST'
    );
  }

  // Whatever else came with it: text read from a sideways page is mostly made up.
  const { turn_needed: turn } = pageTurnSchema.parse(json);
  if (turn !== 0) throw new SidewaysPageError(turn);

  const parsed = pageExtractionSchema.safeParse(readBoldMarks(json));
  if (!parsed.success) {
    const where = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new AppError('AI-এর উত্তরের কিছু অংশ সঠিক গঠনে নেই।', 400, 'BAD_REQUEST', where);
  }
  if (parsed.data.questions.length + parsed.data.sections.length + parsed.data.loose_answers.length === 0) {
    throw new AppError('এই উত্তরে কোনো প্রশ্ন, নোট বা উত্তরমালা পাওয়া যায়নি।', 400, 'BAD_REQUEST');
  }
  return parsed.data;
}
