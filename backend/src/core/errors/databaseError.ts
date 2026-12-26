import { logger } from '../logger/logger.js';
import { AppError, type ErrorCode } from './AppError.js';

/** Postgres error codes the sender can do something about. */
const KNOWN: Record<string, [status: number, code: ErrorCode, message: string]> = {
  '23503': [409, 'CONFLICT', 'এটি অন্য কোথাও ব্যবহার হচ্ছে, তাই কাজটি করা যাচ্ছে না।'],
  '23505': [409, 'CONFLICT', 'এটি আগে থেকেই আছে।'],
  '23514': [400, 'BAD_REQUEST', 'তথ্যটি সঠিক নয় বা খুব বড়।'],
  '42501': [403, 'FORBIDDEN', 'এই কাজে আপনার অনুমতি নেই।'],
  '54000': [429, 'TOO_MANY_REQUESTS', 'আজকের সীমা শেষ হয়েছে। কাল আবার চেষ্টা করুন।'],
};

/** What the database says goes to the log; the sender gets a sentence they can act on. */
export function databaseError(
  error: { message: string; code?: string | undefined } | null | undefined,
  fallback = 'কাজটি করা যায়নি। আবার চেষ্টা করুন।'
): AppError {
  const known = KNOWN[error?.code ?? ''];
  if (error) logger.warn('Database refused a request', { code: error.code, message: error.message });
  return known ? new AppError(known[2], known[0], known[1]) : new AppError(fallback, 400, 'BAD_REQUEST');
}
