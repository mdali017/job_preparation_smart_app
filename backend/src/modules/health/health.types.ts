export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  database: 'connected' | 'not_configured' | 'error';
}
