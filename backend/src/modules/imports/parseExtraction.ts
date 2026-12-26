import { AppError } from '../../core/errors/AppError.js';
import { readBoldMarks } from '../articles/index.js';
import { pageExtractionSchema, type PageExtraction } from './imports.schema.js';

/** Accepts bare JSON, a ```json fence, or JSON with chat text around it. */
export function parseExtraction(raw: string): PageExtraction {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  let json: unknown = null;
  if (start !== -1 && end > start) {
    try {
      json = JSON.parse(raw.slice(start, end + 1));
    } catch {
      json = null;
    }
  }
  if (json === null || typeof json !== 'object') {
    throw new AppError(
      'AI-এর উত্তরটি সম্পূর্ণ নয় বা সঠিক JSON নয়। পুরো উত্তরটি আবার কপি করে পেস্ট করুন।',
      400,
      'BAD_REQUEST'
    );
  }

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
