import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(''),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(''),
  OPENAI_API_KEY: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.8-flash'),
  GEMINI_FALLBACK_MODEL: z.string().default('gemini-3.6-flash'),
  GEMINI_EMBEDDING_MODEL: z.string().min(1).default('gemini-embedding-2'),
  /** Only the end-to-end tests point this somewhere else. */
  GEMINI_API_BASE: z.string().url().default('https://generativelanguage.googleapis.com'),
  /** How many proxies stand in front of the server, e.g. 1 on Render or Railway. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  SENTRY_DSN: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid backend environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid backend environment configuration');
}

export const env = parsed.data;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    env.SUPABASE_URL &&
      !env.SUPABASE_URL.includes('your-project-ref') &&
      env.SUPABASE_ANON_KEY &&
      !env.SUPABASE_ANON_KEY.includes('your-supabase-anon-key')
  );
}
