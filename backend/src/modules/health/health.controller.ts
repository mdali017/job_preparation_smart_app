import type { NextFunction, Request, Response } from 'express';
import { HealthService } from './health.service.js';

export class HealthController {
  constructor(private readonly service = new HealthService()) {}

  getHealth = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const health = await this.service.getHealth();
      const statusCode = health.status === 'ok' ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (error) {
      next(error);
    }
  };
}
