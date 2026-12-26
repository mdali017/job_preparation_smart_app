import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { WindowCounter } from './windowCounter.js';

export interface RateLimitOptions {
  maxRequests: number;
  windowSeconds: number;
}

export function tooManyRequests(): AppError {
  return new AppError(
    'অনেক বেশি অনুরোধ পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
    429,
    'TOO_MANY_REQUESTS'
  );
}

export function clientAddress(req: Pick<Request, 'ip' | 'socket'>): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Counts per person when placed after `requireAuth`, else per address. Behind the web
 * host's proxy many learners share an address, so signed-in routes must count people.
 */
export function createRateLimiter({ maxRequests, windowSeconds }: RateLimitOptions) {
  const counter = new WindowCounter(windowSeconds * 1000);
  return (req: Request, res: Response, next: NextFunction): void => {
    const { count, resetAt } = counter.hit(req.authUser?.id ?? clientAddress(req));
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));
    if (count > maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((resetAt - Date.now()) / 1000)));
      next(tooManyRequests());
      return;
    }
    next();
  };
}
