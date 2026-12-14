import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';
import { createUserSupabaseClient } from '../database/supabaseClient.js';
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

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('অনুমোদন টোকেন পাওয়া যায়নি', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError('অবৈধ অনুমোদন টোকেন', 401, 'UNAUTHORIZED');
    }

    const client = createUserSupabaseClient(token);
    const { data: userData, error: userError } = await client.auth.getUser(token);

    if (userError || !userData.user) {
      throw new AppError('লগইন সেশন মেয়াদোত্তীর্ণ বা অবৈধ', 401, 'UNAUTHORIZED');
    }

    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (profileError || !profile) {
      throw new AppError('ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি', 403, 'FORBIDDEN');
    }

    req.authUser = {
      id: userData.user.id,
      email: userData.user.email ?? null,
      role: profile.role as UserRole,
      accessToken: token,
    };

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
