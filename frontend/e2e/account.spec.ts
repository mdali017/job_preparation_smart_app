import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createUser, login, PASSWORD, recoveryLink, sql } from './support/helpers';

test('a forgotten password is replaced through the emailed link, once', async ({ page }) => {
  const user = await createUser();
  await page.goto('/login');
  await page.getByRole('link', { name: 'পাসওয়ার্ড ভুলে গেছেন?' }).click();
  await expect(page.getByRole('heading', { name: 'পাসওয়ার্ড ভুলে গেছেন?' })).toBeVisible();
  await page.getByLabel('ইমেইল ঠিকানা').fill(user.email);
  await page.getByRole('button', { name: 'লিংক পাঠান' }).click();
  await expect(page.getByRole('status')).toContainText('লিংক পাঠানো হয়েছে');

  const link = (await recoveryLink(user.email))!;
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'নতুন পাসওয়ার্ড দিন' })).toBeVisible();
  await page.getByLabel('নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)').fill('brand-new-password');
  await page.getByLabel('আবার লিখুন').fill('something-else');
  await page.getByRole('button', { name: 'পাসওয়ার্ড বদলান' }).click();
  await expect(page.getByText('দুটি পাসওয়ার্ড মিলছে না।')).toBeVisible();
  await page.getByLabel('আবার লিখুন').fill('brand-new-password');
  await page.getByRole('button', { name: 'পাসওয়ার্ড বদলান' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole('button', { name: 'লগআউট' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto(link);
  await expect(page.getByText(/লিংকটির মেয়াদ শেষ/)).toBeVisible();

  await page.goto('/login');
  await page.getByLabel('ইমেইল ঠিকানা').fill(user.email);
  await page.getByLabel('পাসওয়ার্ড').fill(PASSWORD);
  await page.getByRole('button', { name: 'লগইন করুন' }).click();
  await expect(page.getByText('ইমেইল বা পাসওয়ার্ড সঠিক নয়।')).toBeVisible();
  await page.getByLabel('পাসওয়ার্ড').fill('brand-new-password');
  await page.getByRole('button', { name: 'লগইন করুন' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test('a login sent before the page is ready never puts the password in the address', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/login', '/signup']) {
    await page.goto(path);
    await page.getByLabel('ইমেইল ঠিকানা').fill('someone@e2e.test');
    await page.getByLabel('পাসওয়ার্ড').fill('secret-password');
    await page.getByLabel('পাসওয়ার্ড').press('Enter');
    await page.waitForTimeout(500);
    expect(page.url()).not.toContain('secret-password');
  }
  await context.close();
});

test('an unknown address gets the same answer as a known one', async ({ page }) => {
  const email = `nobody-${randomUUID()}@e2e.test`;
  await page.goto('/forgot-password');
  await page.getByLabel('ইমেইল ঠিকানা').fill(email);
  await page.getByRole('button', { name: 'লিংক পাঠান' }).click();
  await expect(page.getByRole('status')).toContainText('লিংক পাঠানো হয়েছে');
  expect(await recoveryLink(email)).toBeNull();
});

test('a learner can delete the account with everything in it', async ({ page }) => {
  const user = await createUser();
  const other = await createUser();
  await sql(`INSERT INTO attempts (user_id, question_id, selected_option, is_correct, source)
    SELECT u.id::uuid, q.id, 'a', false, 'practice'
    FROM (VALUES ('${user.id}'), ('${other.id}')) AS u(id), (SELECT id FROM questions LIMIT 3) q`);
  await sql(`INSERT INTO feedback (user_id, page_url, message) VALUES ('${user.id}', '/x', 'ভালো ${user.id}')`);

  await login(page, user, '/settings');
  await page.getByRole('button', { name: 'অ্যাকাউন্ট মুছুন' }).click();
  await expect(page.getByRole('button', { name: 'চিরতরে মুছে ফেলুন' })).toBeDisabled();
  await page.getByLabel(/আর ফেরত আসবে না/).check();
  await page.getByRole('button', { name: 'চিরতরে মুছে ফেলুন' }).click();
  await expect(page.getByText('আপনার অ্যাকাউন্ট মুছে ফেলা হয়েছে।')).toBeVisible();

  const [left] = await sql(`SELECT
    (SELECT count(*)::int FROM auth.users WHERE id = '${user.id}') AS account,
    (SELECT count(*)::int FROM profiles WHERE id = '${user.id}') AS profile,
    (SELECT count(*)::int FROM attempts WHERE user_id = '${user.id}') AS answers,
    (SELECT count(*)::int FROM feedback WHERE message = 'ভালো ${user.id}' AND user_id IS NULL) AS feedback,
    (SELECT count(*)::int FROM attempts WHERE user_id = '${other.id}') AS others`);
  expect(left).toEqual({ account: 0, profile: 0, answers: 0, feedback: 1, others: 3 });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('staff cannot delete themselves', async ({ page }) => {
  const admin = await createUser('admin');
  await login(page, admin, '/settings');
  await expect(page.getByRole('link', { name: 'পাসওয়ার্ড বদলান' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'অ্যাকাউন্ট মুছুন' })).toHaveCount(0);
  const status = await page.evaluate(async () => {
    const token = document.cookie.split('; ').filter((c) => c.includes('auth-token')).sort()
      .map((c) => decodeURIComponent(c.slice(c.indexOf('=') + 1))).join('');
    const json = token.startsWith('base64-') ? atob(token.slice(7).replaceAll('-', '+').replaceAll('_', '/')) : token;
    const { access_token } = JSON.parse(json) as { access_token: string };
    const response = await fetch('/api/v1/auth/me', { method: 'DELETE', headers: { Authorization: `Bearer ${access_token}` } });
    return response.status;
  });
  expect(status).toBe(403);
});

test('a wrong address, the rules and the privacy page are open to visitors', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'পাতাটি পাওয়া যায়নি' })).toBeVisible();
  await page.getByRole('link', { name: 'গোপনীয়তা নীতি' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'গোপনীয়তা নীতি' })).toBeVisible();
  await page.getByRole('link', { name: 'ব্যবহারের শর্ত' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'ব্যবহারের শর্ত' })).toBeVisible();
});
