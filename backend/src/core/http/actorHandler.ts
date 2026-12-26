import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';

/** The signed-in person a request acts for; their token keeps row level security in force. */
export interface Actor {
  userId: string;
  accessToken: string;
}

type ActorHandler = (req: Request, actor: Actor) => Promise<{ status?: number; body: unknown }>;

/** Shared wrapper: signed-in actor in, JSON out, errors to the error middleware. */
export function handleAsActor(handler: ActorHandler) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authUser) throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
      const { status = 200, body } = await handler(req, {
        userId: req.authUser.id,
        accessToken: req.authUser.accessToken,
      });
      res.status(status).json(body);
    } catch (error) {
      next(error);
    }
  };
}
