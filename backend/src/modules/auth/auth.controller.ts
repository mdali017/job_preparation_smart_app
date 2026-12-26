import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../core/errors/AppError.js';
import { updateProfileSchema } from './auth.schema.js';
import { AuthService } from './auth.service.js';
import type { UpdateProfileInput } from './auth.types.js';

export class AuthController {
  constructor(private readonly service = new AuthService()) {}

  getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authUser) {
        throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
      }
      const profile = await this.service.getMyProfile(req.authUser.id, req.authUser.accessToken);
      res.status(200).json({ profile });
    } catch (error) {
      next(error);
    }
  };

  updateMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authUser) {
        throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
      }
      const parsed = updateProfileSchema.parse(req.body);
      const input: UpdateProfileInput = {};
      if (parsed.full_name !== undefined) input.full_name = parsed.full_name;
      if (parsed.target_exam !== undefined) input.target_exam = parsed.target_exam;
      if (parsed.exam_date !== undefined) input.exam_date = parsed.exam_date;
      if (parsed.daily_goal !== undefined) input.daily_goal = parsed.daily_goal;

      const profile = await this.service.updateMyProfile(
        req.authUser.id,
        req.authUser.accessToken,
        input
      );
      res.status(200).json({ profile });
    } catch (error) {
      next(error);
    }
  };

  deleteMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.authUser) {
        throw new AppError('অনুগ্রহ করে লগইন করুন', 401, 'UNAUTHORIZED');
      }
      await this.service.deleteMyAccount(req.authUser.id, req.authUser.accessToken);
      res.status(200).json({ deleted: true });
    } catch (error) {
      next(error);
    }
  };

  adminCheck = (_req: Request, res: Response): void => {
    res.status(200).json({ authorized: true });
  };
}
