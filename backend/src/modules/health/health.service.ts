import { HealthRepository } from './health.repository.js';
import type { HealthStatus } from './health.types.js';

export class HealthService {
  constructor(private readonly repository = new HealthRepository()) {}

  async getHealth(): Promise<HealthStatus> {
    const database = await this.repository.checkDatabaseConnectivity();

    return {
      status: database === 'error' ? 'degraded' : 'ok',
      service: 'chakri-prep-backend',
      timestamp: new Date().toISOString(),
      database,
    };
  }
}
