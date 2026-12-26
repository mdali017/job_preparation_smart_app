import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import { logger } from '../logger/logger.js';

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'ইনপুট ডেটা সঠিক নয়',
        details: error.flatten().fieldErrors,
      },
    });
    return;
  }

  // A broken or too large body is the sender's mistake; it must not fill the error log.
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({
      error: { code: 'BAD_REQUEST', message: 'অনুরোধটি পড়া যায়নি বা খুব বড়' },
    });
    return;
  }

  logger.error('Unhandled backend error', {
    error: error instanceof Error ? error.message : String(error),
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'সার্ভারে একটি অপ্রত্যাশিত ত্রুটি ঘটেছে',
    },
  });
}
