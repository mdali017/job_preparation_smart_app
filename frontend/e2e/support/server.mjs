// Stands in for Supabase (auth, REST, storage) and the AI service during the tests.
// For tests only: passwords are plain text and /test/sql runs whatever it is given.
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { createDatabase } from './database.mjs';
import { answerGemini } from './gemini.mjs';
import { runRest } from './rest.mjs';

const PORT = Number(process.env.FAKE_SUPABASE_PORT ?? 54399);
const SERVICE_KEY = 'e2e-service-key';
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const db = await createDatabase();
const users = new Map();
/** The last recovery mail to each address: where its link leads and the code in it. */
const recoveryMails = new Map();
const files = new Map();

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const publicUser = ({ id, email, createdAt }) => ({
  id,
  email,
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: createdAt,
});

function newSession(user) {
  const expires_at = Math.floor(Date.now() / 1000) + 36_000;
  const claims = { sub: user.id, exp: expires_at, role: 'authenticated' };
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.${encode('signature')}`,
    token_type: 'bearer',
    expires_in: 36_000,
    expires_at,
    refresh_token: user.id,
    user: publicUser(user),
  };
}

function userOf(request) {
  try {
    const { sub } = JSON.parse(
      Buffer.from((request.headers.authorization ?? '').split('.')[1], 'base64url').toString()
    );
    return [...users.values()].find((user) => user.id === sub) ?? null;
  } catch {
    return null;
  }
}

async function addUser({ email, password, name = '', role = 'learner' }) {
  const user = { id: randomUUID(), email, password, createdAt: new Date().toISOString() };
  await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [
    user.id,
    email,
    { full_name: name },
  ]);
  if (role !== 'learner') {
    await db.query('UPDATE profiles SET role = $1::user_role WHERE id = $2', [role, user.id]);
  }
  users.set(email, user);
  return user;
}

async function handleAuth(request, url, body) {
  switch (url.pathname) {
    case '/auth/v1/signup': {
      if (users.has(body.email)) return [422, { message: 'User already registered' }];
      return [200, newSession(await addUser({ ...body, name: body.data?.full_name }))];
    }
    case '/auth/v1/recover': {
      if (users.has(body.email)) {
        const link = new URL(url.searchParams.get('redirect_to'));
        link.searchParams.set('code', randomUUID());
        recoveryMails.set(body.email, link);
      }
      return [200, {}];
    }
    case '/auth/v1/token': {
      if (body.auth_code) {
        const mail = [...recoveryMails].find(([, m]) => m.searchParams.get('code') === body.auth_code);
        if (!mail || !body.code_verifier) return [400, { error: 'invalid_grant' }];
        recoveryMails.delete(mail[0]);
        return [200, newSession(users.get(mail[0]))];
      }
      const user = body.refresh_token
        ? [...users.values()].find((u) => u.id === body.refresh_token)
        : users.get(body.email);
      const allowed = user && (body.refresh_token || user.password === body.password);
      return allowed ? [200, newSession(user)] : [400, { error: 'invalid_grant' }];
    }
    case '/auth/v1/user': {
      const user = userOf(request);
      if (user && request.method === 'PUT') user.password = body.password;
      return user ? [200, publicUser(user)] : [401, { message: 'Not signed in' }];
    }
    default: {
      const [, id] = /^\/auth\/v1\/admin\/users\/(.+)$/.exec(url.pathname) ?? [];
      if (id) {
        if (request.headers.authorization !== `Bearer ${SERVICE_KEY}`) return [403, {}];
        const known = [...users.values()].find((user) => user.id === id);
        if (!known) return [404, { message: 'User not found' }];
        if (request.method !== 'DELETE') return [200, publicUser(known)];
        await db.query('DELETE FROM auth.users WHERE id = $1', [id]);
        users.delete(known.email);
        return [200, {}];
      }
      return [204, null];
    }
  }
}

async function handleRest(request, url, body) {
  const isService = request.headers.authorization === `Bearer ${SERVICE_KEY}`;
  const user = isService ? null : userOf(request);
  const role = isService ? 'service_role' : user ? 'authenticated' : 'anon';
  // One transaction per call, with the caller's role, so row level security is really tested.
  const data = await db.transaction(async (tx) => {
    await tx.query(`SELECT set_config('app.user_id', $1, true), set_config('app.role', $2, true)`, [
      user?.id ?? '',
      role,
    ]);
    await tx.exec(`SET LOCAL ROLE ${role}`);
    return runRest(tx, {
      method: request.method,
      path: url.pathname.slice('/rest/v1/'.length),
      params: url.searchParams,
      body,
      prefer: request.headers.prefer ?? '',
    });
  });
  const wantsOne = (request.headers.accept ?? '').includes('pgrst.object');
  if (!wantsOne || !Array.isArray(data)) return [data === null ? 204 : 200, data];
  return data.length === 1
    ? [200, data[0]]
    : [406, { code: 'PGRST116', message: 'Not one row', details: `The result contains ${data.length} rows` }];
}

function handleStorage(request, url, body, raw) {
  const path = decodeURIComponent(url.pathname.slice('/storage/v1/object/'.length));
  if (path === 'list/papers') {
    const names = [...files.keys()].filter((key) => key.startsWith(`${body.prefix}/`));
    return [200, names.map((key) => ({ name: key.slice(body.prefix.length + 1) }))];
  }
  if (path === 'sign/papers') {
    return [200, body.paths.map((p) => ({ path: p, signedURL: `/object/sign/papers/${p}?token=t`, error: null }))];
  }
  if (request.method === 'GET') return [200, PIXEL, 'image/png'];
  files.set(path.replace(/^papers\//, ''), raw);
  return [200, { Key: path, Id: randomUUID() }];
}

async function handle(request, url, raw) {
  const isJson = (request.headers['content-type'] ?? '').includes('json');
  const body = isJson && raw.length > 0 ? JSON.parse(raw.toString()) : undefined;
  if (url.pathname === '/test/ready') return [200, { ok: true }];
  if (url.pathname === '/test/sql') return [200, (await db.query(raw.toString())).rows];
  if (url.pathname === '/test/users') return [200, { id: (await addUser(body)).id }];
  if (url.pathname === '/test/recovery-link') {
    return [200, { link: recoveryMails.get(url.searchParams.get('email'))?.href ?? null }];
  }
  if (url.pathname.startsWith('/auth/v1/')) return handleAuth(request, url, body);
  if (url.pathname.startsWith('/rest/v1/')) return handleRest(request, url, body);
  if (url.pathname.startsWith('/storage/v1/')) return handleStorage(request, url, body, raw);
  if (url.pathname.startsWith('/v1beta/')) return [200, answerGemini(url.pathname, body)];
  return [404, { message: 'Not found' }];
}

const STATUS_OF = { 42501: 403, 23505: 409 };

http
  .createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    let status = 200;
    let body = null;
    let type = 'application/json';
    if (request.method !== 'OPTIONS') {
      try {
        const url = new URL(request.url, 'http://localhost');
        [status, body, type = 'application/json'] = await handle(request, url, Buffer.concat(chunks));
      } catch (error) {
        status = STATUS_OF[error.code] ?? 400;
        body = { code: error.code ?? 'TEST', message: error.message, details: null, hint: null };
      }
    }
    response.writeHead(status, {
      'content-type': type,
      'content-range': `0-0/${Array.isArray(body) ? body.length : 1}`,
      'access-control-allow-origin': '*',
      'access-control-allow-methods': '*',
      'access-control-allow-headers': `*, authorization, ${request.headers['access-control-request-headers'] ?? ''}`,
      'access-control-expose-headers': '*',
    });
    response.end(body === null ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body));
  })
  .listen(PORT, () => console.log(`Test services on ${PORT}`));
