import { createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { createUserSupabaseClient } from '../database/supabaseClient.js';
import { clientAddress, tooManyRequests } from '../rate-limit/rateLimiter.js';
import { WindowCounter } from '../rate-limit/windowCounter.js';
import type { UserRole } from '../../shared/roles.js';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  role: UserRole;
  accessToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

/** A checked token is trusted this long; the database still checks it on every query. */
const REMEMBER_MS = 30_000;
const MAX_REMEMBERED = 20_000;
/** Refused tokens one address may send per minute before it has to wait. */
const MAX_REFUSED = 100;

const remembered = new Map<string, { user: AuthenticatedUser; until: number }>();
const refused = new WindowCounter(60_000);

const sessionOver = () =>
  new AppError('লগইন সেশন মেয়াদোত্তীর্ণ বা অবৈধ', 401, 'UNAUTHORIZED');

/** Made-up and expired tokens are turned away without asking Supabase. */
function couldBeValid(token: string): boolean {
  try {
    const parts = token.split('.');
    const claims = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString()) as {
      exp?: unknown;
    };
    return parts.length === 3 && typeof claims.exp === 'number' && claims.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

async function checkToken(token: string): Promise<AuthenticatedUser> {
  if (!couldBeValid(token)) throw sessionOver();
  const client = createUserSupabaseClient(token);
  const { data: userData, error: userError } = await client.auth.getUser(token);
  if (userError && (!userError.status || userError.status >= 500)) {
    throw new AppError(
      'এখন লগইন যাচাই করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।',
      503,
      'SERVICE_UNAVAILABLE'
    );
  }
  if (userError || !userData.user) throw sessionOver();

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .single();
  if (profileError || !profile) {
    throw new AppError('ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি', 403, 'FORBIDDEN');
  }
  return {
    id: userData.user.id,
    email: userData.user.email ?? null,
    role: profile.role as UserRole,
    accessToken: token,
  };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
    if (!token) throw new AppError('অনুমোদন টোকেন পাওয়া যায়নি', 401, 'UNAUTHORIZED');

    const key = createHash('sha256').update(token).digest('base64url');
    const known = remembered.get(key);
    if (known && known.until > Date.now()) {
      req.authUser = known.user;
      next();
      return;
    }
    remembered.delete(key);

    // People already signed in were let through above, so a flood does not stop them.
    const address = clientAddress(req);
    if ((refused.read(address)?.count ?? 0) >= MAX_REFUSED) throw tooManyRequests();
    try {
      const user = await checkToken(token);
      if (remembered.size >= MAX_REMEMBERED) {
        const oldest = remembered.keys().next().value;
        if (oldest !== undefined) remembered.delete(oldest);
      }
      remembered.set(key, { user, until: Date.now() + REMEMBER_MS });
      req.authUser = user;
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 401) refused.hit(address);
      throw error;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(allowedRoles: readonly UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError('অনুগ্রহ করে প্রথমে লগইন করুন', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(new AppError('এই পেজ বা কার্যক্রমে আপনার অনুমতি নেই', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}
