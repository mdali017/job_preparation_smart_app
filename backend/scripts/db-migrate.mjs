import { readFileSync } from 'node:fs';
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

  // With the certificate the script knows it is really talking to Supabase before it sends
  // the owner's password. Without one that cannot be checked, so CI refuses to go on.
  const given = process.env.DATABASE_CA_CERT?.trim();
  const ca = given && !given.startsWith('-----BEGIN') ? readFileSync(given, 'utf8') : given;
  if (!isLocal && !ca) {
    const advice = 'DATABASE_CA_CERT is not set, so the database server cannot be verified.';
    if (process.env.CI) throw new Error(advice);
    console.warn(`Warning: ${advice} Use a network you trust. See docs/deploy.md, step 2.`);
  }

  return {
    host,
    port,
    user,
    password,
    database: dbName,
    ssl: isLocal ? false : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  };
}

/**
 * Runs all pending migrations in one transaction and rolls it back, so a mistake shows up
 * without changing anything. Tables are locked meanwhile, so keep it to a quiet hour.
 */
async function checkPending() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error('DATABASE_URL is missing in backend/.env');
  const client = new Client(parsePostgresConfig(databaseUrl));
  await client.connect();
  try {
    const known = await client.query(`SELECT to_regclass('public._schema_migrations') AS name`);
    const applied = known.rows[0].name
      ? (await client.query('SELECT filename FROM public._schema_migrations')).rows.map((r) => r.filename)
      : [];
    const pending = (await fs.readdir(migrationsDir))
      .filter((name) => name.endsWith('.sql') && !applied.includes(name))
      .sort();
    if (pending.length === 0) {
      console.log('Dry run: nothing to apply.');
      return;
    }
    await client.query('BEGIN');
    try {
      if (!known.rows[0].name) {
        await client.query('CREATE TABLE public._schema_migrations (filename text PRIMARY KEY)');
      }
      await client.query(`SET LOCAL lock_timeout = '5s'`);
      for (const file of pending) {
        try {
          await client.query(await fs.readFile(path.join(migrationsDir, file), 'utf8'));
          console.log(`Dry run, works: ${file}`);
        } catch (err) {
          throw new Error(`Dry run failed in ${file}: ${err instanceof Error ? err.message : err}`);
        }
      }
    } finally {
      await client.query('ROLLBACK');
    }
    console.log(`Dry run finished: ${pending.length} to apply, nothing was changed.`);
  } finally {
    await client.end();
  }
}

async function main() {
  const shouldSeed = process.argv.includes('--seed');
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) return checkPending();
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
