// A real Postgres in memory with the project's own migrations and seed data, plus the few
// Supabase parts the migrations expect (auth.users, auth.uid(), storage tables, API roles).
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { vector } from '@electric-sql/pglite-pgvector';

const SUPABASE_DIR = new URL('../../../backend/supabase/', import.meta.url);

const SUPABASE_PARTS = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA storage;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  CREATE TABLE auth.users (
    id uuid PRIMARY KEY, email text UNIQUE, raw_user_meta_data jsonb DEFAULT '{}'
  );
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE
    AS $$ SELECT current_setting('app.role', true) $$;
  CREATE TABLE storage.buckets (
    id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
  CREATE TABLE public._schema_migrations (filename text PRIMARY KEY);
  -- Supabase opens new tables and functions to its API roles unless a migration closes them.
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
`;

/** Enough published questions for a 25-question test and a 10-day plan. */
const EXTRA_QUESTIONS = `
  INSERT INTO topics (subject_id, name_bn)
    SELECT id, name_bn || ': পরীক্ষার টপিক' FROM subjects WHERE slug IN ('english', 'gk', 'math');
  INSERT INTO questions (
    subject_id, topic_id, question_text, options, correct_option, explanation, status, answer_verified
  )
    SELECT t.subject_id, t.id, t.name_bn || ', নমুনা প্রশ্ন ' || n,
           '["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ"]', 'b', 'দ্বিতীয়টি সঠিক।', 'published', true
    FROM topics t CROSS JOIN generate_series(1, 30) n
    -- Only a few topics: most of the real list has no questions here, as in a young app.
    WHERE t.name_bn LIKE '%: পরীক্ষার টপিক' OR t.id IN (SELECT topic_id FROM questions);
`;

export async function createDatabase() {
  const db = new PGlite({ extensions: { vector, pg_trgm, pgcrypto } });
  await db.exec(SUPABASE_PARTS);
  const migrations = new URL('migrations/', SUPABASE_DIR);
  for (const name of (await fs.readdir(migrations)).filter((f) => f.endsWith('.sql')).sort()) {
    try {
      await db.exec(await fs.readFile(new URL(name, migrations), 'utf8'));
    } catch (error) {
      throw new Error(`Migration ${name} failed: ${error.message}`);
    }
  }
  await db.exec(await fs.readFile(new URL('seed.sql', SUPABASE_DIR), 'utf8'));
  await db.exec(EXTRA_QUESTIONS);
  return db;
}
