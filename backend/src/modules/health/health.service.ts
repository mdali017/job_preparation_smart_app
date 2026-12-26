import { HealthRepository } from './health.repository.js';
import type { HealthStatus } from './health.types.js';

const REMEMBER_MS = 10_000;

export class HealthService {
  private last: { check: Promise<HealthStatus['database']>; at: number } | null = null;

  constructor(private readonly repository = new HealthRepository()) {}

  async getHealth(): Promise<HealthStatus> {
    if (!this.last || Date.now() - this.last.at > REMEMBER_MS) {
      this.last = { check: this.repository.checkDatabaseConnectivity(), at: Date.now() };
    }
    const database = await this.last.check;

    return {
      status: database === 'error' ? 'degraded' : 'ok',
      service: 'chakri-prep-backend',
      timestamp: new Date().toISOString(),
      database,
    };
  }
}
