import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');
const migrationsDir = path.join(backendRoot, 'supabase', 'migrations');
const seedPath = path.join(backendRoot, 'supabase', 'seed.sql');

function parsePostgresConfig(rawUrl) {
  const cleaned = rawUrl.trim().replace(/^['"]|['"]$/g, '');
  const schemeIdx = cleaned.indexOf('://');
  if (schemeIdx === -1) {
    throw new Error('Invalid DATABASE_URL format');
  }

  const afterScheme = cleaned.slice(schemeIdx + 3);
  const lastAtIdx = afterScheme.lastIndexOf('@');
  if (lastAtIdx === -1) {
    throw new Error('Invalid DATABASE_URL format: missing @');
  }

  const credentials = afterScheme.slice(0, lastAtIdx);
  const hostAndDb = afterScheme.slice(lastAtIdx + 1);
  const firstColonIdx = credentials.indexOf(':');
  if (firstColonIdx === -1) {
    throw new Error('Invalid DATABASE_URL format: missing password separator');
  }

  const user = decodeURIComponent(credentials.slice(0, firstColonIdx));
  const rawPassword = credentials.slice(firstColonIdx + 1);
  let password = rawPassword;
  try {
    password = decodeURIComponent(rawPassword);
  } catch {
    password = rawPassword;
  }

  const slashIdx = hostAndDb.indexOf('/');
  const hostPort = slashIdx === -1 ? hostAndDb : hostAndDb.slice(0, slashIdx);
  const dbAndQuery = slashIdx === -1 ? 'postgres' : hostAndDb.slice(slashIdx + 1);
  const dbName = (dbAndQuery.split('?')[0] || 'postgres').trim();

  const portColonIdx = hostPort.lastIndexOf(':');
  const host = portColonIdx === -1 ? hostPort : hostPort.slice(0, portColonIdx);
  const port = portColonIdx === -1 ? 5432 : Number(hostPort.slice(portColonIdx + 1)) || 5432;

  const isLocal = host === 'localhost' || host === '127.0.0.1';

  return {
    host,
    port,
    user,
    password,
    database: dbName,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  };
}

async function main() {
  const shouldSeed = process.argv.includes('--seed');
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    console.error('DATABASE_URL is missing in backend/.env');
    process.exit(1);
  }

  const client = new Client(parsePostgresConfig(databaseUrl));
  await client.connect();
  console.log('Connected to PostgreSQL.');

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public._schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const files = (await fs.readdir(migrationsDir))
      .filter((name) => name.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const existing = await client.query(
        'SELECT 1 FROM public._schema_migrations WHERE filename = $1',
        [file]
      );

      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      console.log(`Applying migration: ${file}`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO public._schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`Applied: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(
          `Migration ${file} failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    if (shouldSeed) {
      const seedSql = await fs.readFile(seedPath, 'utf8');
      console.log('Applying seed.sql...');
      await client.query('BEGIN');
      try {
        await client.query(seedSql);
        await client.query('COMMIT');
        console.log('Applied: seed.sql');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`seed.sql failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const summary = await client.query(`
      SELECT
        (SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_schema_migrations') AS table_count,
        (SELECT count(*) FROM pg_tables t JOIN pg_class c ON c.relname = t.tablename JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname WHERE t.schemaname = 'public' AND t.tablename <> '_schema_migrations' AND c.relrowsecurity = true) AS rls_enabled_count,
        (SELECT count(*) FROM public.exams) AS exams_count,
        (SELECT count(*) FROM public.subjects) AS subjects_count,
        (SELECT count(*) FROM public.topics) AS topics_count,
        (SELECT count(*) FROM public.questions) AS questions_count,
        (SELECT count(*) FROM public.question_repeat_counts) AS repeat_view_count;
    `);

    console.log('Verification summary:', summary.rows[0]);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
