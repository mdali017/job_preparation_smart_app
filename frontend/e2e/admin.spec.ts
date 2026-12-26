import path from 'node:path';
import { expect, test } from '@playwright/test';
import { createUser, login, sql } from './support/helpers';
import { IMPORTED_NOTE, IMPORTED_QUESTION } from './support/gemini.mjs';

test('a learner cannot open admin pages or see drafts', async ({ page, request }) => {
  const learner = await createUser();
  await login(page, learner);
  for (const url of ['/admin', '/admin/imports', '/admin/notes', '/admin/reports']) {
    const response = await page.goto(url);
    expect(response?.status(), url).toBe(403);
  }

  const { access_token } = (await (
    await request.post('http://localhost:54399/auth/v1/token', {
      data: { email: learner.email, password: 'e2e-password' },
    })
  ).json()) as { access_token: string };
  const headers = { Authorization: `Bearer ${access_token}` };
  for (const url of ['/api/v1/imports', '/api/v1/questions', '/api/v1/articles', '/api/v1/duplicates']) {
    expect((await request.get(url, { headers })).status(), url).toBe(403);
    expect((await request.get(url)).status(), url).toBe(401);
  }
  const direct = await request.get('http://localhost:54399/rest/v1/questions?select=id,correct_option', { headers });
  expect(await direct.json()).toEqual([]);
  const snapshots = await request.get('http://localhost:54399/rest/v1/test_questions?select=question_snapshot', { headers });
  expect(await snapshots.json()).toEqual([]);
});

test('visitors get nothing from the database but the list of subjects', async ({ request }) => {
  const open = await sql(
    `SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
     AND NOT relrowsecurity AND relname <> '_schema_migrations'`
  );
  expect(open).toEqual([]);
  // Trigger functions cannot be called, and the others must not be open to visitors.
  const callable = await sql<{ proname: string }>(
    `SELECT DISTINCT proname FROM pg_proc p JOIN pg_type t ON t.oid = p.prorettype
     WHERE pronamespace = 'public'::regnamespace AND t.typname <> 'trigger'
       AND has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')`
  );
  expect(callable.map((f) => f.proname).sort()).toEqual([
    'current_user_role',
    'is_admin',
    'is_editor_or_admin',
  ]);
  for (const table of ['questions', 'profiles', 'attempts', 'tests', 'learner_question_prompts']) {
    const response = await request.get(`http://localhost:54399/rest/v1/${table}?select=id`);
    if (response.ok()) expect(await response.json(), table).toEqual([]);
  }
});

test('a login link cannot lead to another site', async ({ page }) => {
  const learner = await createUser();
  await page.goto('/login?next=%2F%09%2Fevil.example%2Fx');
  await page.getByLabel('ইমেইল ঠিকানা').fill(learner.email);
  await page.getByLabel('পাসওয়ার্ড').fill('e2e-password');
  await page.getByRole('button', { name: 'লগইন করুন' }).click();
  await expect(page).toHaveURL('http://localhost:3100/dashboard');
});

test('scripts typed into a question are shown as text', async ({ page }) => {
  const [topic] = await sql<{ id: string }>(
    `INSERT INTO topics (subject_id, name_bn) SELECT id, 'স্ক্রিপ্ট ' || gen_random_uuid() FROM subjects LIMIT 1 RETURNING id`
  );
  await sql(
    `INSERT INTO questions (subject_id, topic_id, question_text, options, correct_option, status, answer_verified)
     SELECT subject_id, id, '<script>window.hacked = 1</script><img src=x onerror="window.hacked = 1">',
            '["ক","খ","গ","ঘ"]', 'a', 'published', true FROM topics WHERE id = '${topic!.id}'`
  );
  await login(page, await createUser(), `/practice/${topic!.id}`);
  await expect(page.getByText('<script>window.hacked = 1</script>', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});

test('a paper goes from upload to a learner', async ({ page, browser }) => {
  // The same page read twice is linked to the first question, so both screen sizes share one.
  test.skip(test.info().project.name === 'mobile', 'Checked once; staff work on a computer');
  await login(page, await createUser('admin'), '/admin/imports/new');
  await page.getByLabel('নাম', { exact: true }).fill('ই-টু-ই বইয়ের পাতা');
  await page
    .getByRole('combobox', { name: 'বিষয়', exact: true })
    .selectOption({ label: 'বাংলা ভাষা ও সাহিত্য' });
  await page.getByRole('combobox', { name: /টপিক/ }).selectOption({ index: 1 });
  await page.locator('input[type=file]').setInputFiles(path.join(__dirname, 'fixtures/paper.pdf'));
  await expect(page.getByRole('img', { name: /পাতা ৩/ })).toBeVisible();
  for (const number of [3, 2]) {
    await page.getByRole('button', { name: 'ছবি বাদ দিন' }).nth(number - 1).click();
  }
  await page.getByRole('button', { name: 'আপলোড করে পড়া শুরু করুন' }).click();

  const card = page.getByRole('article').filter({ hasText: IMPORTED_QUESTION });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: IMPORTED_NOTE })).toBeVisible();
  await expect(page.locator('strong', { hasText: '১৯৭১' })).toBeVisible();
  await card.getByRole('button', { name: 'প্রকাশ করুন' }).click();
  await expect(card.getByText('প্রকাশিত')).toBeVisible();

  const [question] = await sql<{ topic_id: string }>(
    `SELECT topic_id FROM questions WHERE question_text = '${IMPORTED_QUESTION}' AND status = 'published'`
  );
  const learner = await (await browser.newContext()).newPage();
  await login(learner, await createUser(), `/practice/${question!.topic_id}`);
  await expect(async () => {
    await learner.mouse.wheel(0, 5000);
    await expect(learner.getByText(IMPORTED_QUESTION)).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test('an AI draft is published only by the editor', async ({ page, browser }) => {
  const [topic] = await sql<{ id: string; name_bn: string }>(
    `WITH t AS (
       INSERT INTO topics (subject_id, name_bn)
       SELECT id, 'খসড়া ' || left(gen_random_uuid()::text, 8) FROM subjects LIMIT 1 RETURNING *
     ), q AS (
       INSERT INTO questions (subject_id, topic_id, question_text, options, correct_option, status, answer_verified)
       SELECT subject_id, id, 'খসড়ার প্রশ্ন ' || n, '["১","২","৩","৪"]', 'b', 'published', true
       FROM t CROSS JOIN generate_series(1, 6) n
     ) SELECT id, name_bn FROM t`
  );
  await login(page, await createUser('admin'), `/admin/notes/${topic!.id}`);
  await page.getByRole('button', { name: 'AI খসড়া তৈরি করুন' }).click();
  await expect(page.getByText('খসড়া সারাংশ')).toBeVisible();
  await page.getByRole('button', { name: 'খসড়া সংরক্ষণ' }).click();
  await expect(page.getByText('সংরক্ষণ হয়েছে।')).toBeVisible();

  const learner = await (await browser.newContext()).newPage();
  await login(learner, await createUser(), `/articles/${topic!.id}`);
  await expect(learner.getByText('এই টপিকের নোট এখনো প্রকাশ হয়নি।')).toBeVisible();

  await page.getByRole('button', { name: 'যাচাই করে প্রকাশ করুন' }).click();
  await expect(page.getByText('প্রকাশিত নোট')).toBeVisible();
  await learner.reload();
  await expect(learner.locator('strong', { hasText: 'সঠিক' })).toBeVisible();
  await learner.getByRole('button', { name: 'পরে পড়ব' }).click();
  await learner.getByRole('button', { name: 'এই টপিকে ৫টি প্রশ্ন দিন' }).click();
  await expect(learner.getByText('০/৫')).toBeVisible();
  await learner.goto('/articles');
  await expect(learner.getByRole('heading', { name: 'পরে পড়ব' })).toBeVisible();
});
