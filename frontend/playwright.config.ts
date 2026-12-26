import { defineConfig, devices } from '@playwright/test';

const WEB = 'http://localhost:3100';
const API = 'http://localhost:4100';
const SUPABASE = 'http://localhost:54399';

/** Real servers of this project, talking to a stand-in for Supabase and the AI service. */
export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB,
    locale: 'bn-BD',
    trace: 'retain-on-failure',
    // Windows already has Edge, so nothing needs to be downloaded there.
    channel: process.platform === 'win32' && !process.env.CI ? 'msedge' : undefined,
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } },
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: 'node e2e/support/server.mjs',
      url: `${SUPABASE}/test/ready`,
      timeout: 60_000,
    },
    {
      command: 'node node_modules/tsx/dist/cli.mjs src/server.ts',
      cwd: '../backend',
      url: `${API}/api/health`,
      timeout: 60_000,
      env: {
        PORT: '4100',
        CORS_ORIGIN: WEB,
        SUPABASE_URL: SUPABASE,
        SUPABASE_ANON_KEY: 'e2e-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'e2e-service-key',
        GEMINI_API_KEY: 'e2e-gemini-key',
        GEMINI_API_BASE: SUPABASE,
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: '',
        SENTRY_DSN: '',
      },
    },
    {
      command: 'npm run build && node node_modules/next/dist/bin/next start -p 3100',
      url: `${WEB}/login`,
      timeout: 240_000,
      env: {
        NEXT_DIST_DIR: '.next-e2e',
        NEXT_PUBLIC_SUPABASE_URL: SUPABASE,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-anon-key',
        NEXT_PUBLIC_BACKEND_URL: API,
        NEXT_PUBLIC_SENTRY_DSN: '',
      },
    },
  ],
});
