import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createUser, LETTER, login, option, PASSWORD, sql, type OptionKey } from './support/helpers';

test('a new learner signs up, sets a goal and finishes the first daily task', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('আপনার পূর্ণ নাম').fill('নতুন শিক্ষার্থী');
  await page.getByLabel('ইমেইল ঠিকানা').fill(`new-${randomUUID()}@e2e.test`);
  await page.getByLabel('পাসওয়ার্ড').fill(PASSWORD);
  await page.getByRole('button', { name: 'নিবন্ধন করুন' }).click();

  await expect(page.getByRole('heading', { name: 'আপনার লক্ষ্য ঠিক করুন' })).toBeVisible();
  await page.getByLabel(/বিসিএস/).check();
  await page.getByRole('button', { name: 'শুরু করুন' }).click();

  await expect(page.getByText('১০টি প্রশ্নের ০টি হয়েছে')).toBeVisible();
  await page.getByRole('link', { name: 'শুরু করুন' }).click();
  for (let done = 1; done <= 10; done += 1) {
    await option(page, 'খ').click();
    await expect(page.getByText(/^(সঠিক|ভুল) হয়েছে।/)).toBeVisible();
    await page.getByRole('button', { name: done < 10 ? 'পরের প্রশ্ন' : 'ফলাফল দেখুন' }).click();
  }
  await expect(page.getByRole('heading', { name: 'টাস্ক শেষ!' })).toBeVisible();
  await page.getByRole('link', { name: 'ড্যাশবোর্ডে যান' }).click();
  await expect(page.getByText('১ দিন', { exact: true })).toBeVisible();
});

test('a Bangla-only focus plan fills the daily task with Bangla questions', async ({ page }) => {
  const user = await createUser();
  await login(page, user, '/plans/new');
  await page.getByLabel(/বাংলা ভাষা ও সাহিত্য/).check();
  await page.getByRole('button', { name: 'প্ল্যান শুরু করুন' }).click();
  await page.getByRole('link', { name: 'আজকের টাস্ক' }).click();
  await expect(page.getByText('প্ল্যান: বাংলা ভাষা ও সাহিত্য')).toBeVisible();

  const subjects = await sql(
    `SELECT DISTINCT s.slug FROM daily_tasks t CROSS JOIN unnest(t.question_ids) q(id)
     JOIN questions ON questions.id = q.id JOIN subjects s ON s.id = questions.subject_id
     WHERE t.user_id = '${user.id}'`
  );
  expect(subjects).toEqual([{ slug: 'bangla' }]);

  await page.goto('/plans/new');
  await page.getByLabel(/ইংরেজি/).check();
  await page.getByLabel(/কত দিন/).fill('3');
  await page.getByRole('button', { name: 'প্ল্যান শুরু করুন' }).click();
  await expect(page.getByText(/আপনার একটি প্ল্যান চলছে/)).toBeVisible();
});

test('a report reaches the admin queue and can be closed', async ({ page, browser }) => {
  const learner = await createUser();
  const [topic] = await sql<{ topic_id: string }>(
    `SELECT topic_id FROM questions WHERE status = 'published' LIMIT 1`
  );
  await login(page, learner, `/practice/${topic!.topic_id}`);
  const note = `ই-টু-ই নোট ${randomUUID()}`;
  const card = page.getByRole('article').first();
  await card.getByRole('button', { name: 'ভুল রিপোর্ট করুন' }).click();
  await card.getByLabel('বিস্তারিত (ঐচ্ছিক)').fill(note);
  await card.getByRole('button', { name: 'পাঠান' }).click();
  await expect(card.getByText('ধন্যবাদ। আমরা প্রশ্নটি আবার দেখব।')).toBeVisible();

  const staff = await (await browser.newContext()).newPage();
  await login(staff, await createUser('admin'), '/admin/reports');
  const report = staff.getByRole('listitem').filter({ hasText: note });
  await expect(report).toBeVisible();
  await report.getByRole('button', { name: 'সমাধান হয়েছে' }).click();
  await expect(report).toHaveCount(0);
});

test('progress shows weak topics and offers a plan for them', async ({ page }) => {
  const user = await createUser();
  const [topic] = await sql<{ id: string; name_bn: string }>(
    `SELECT t.id, t.name_bn FROM topics t JOIN questions q ON q.topic_id = t.id
     WHERE q.status = 'published' GROUP BY t.id HAVING count(*) >= 6 ORDER BY t.id LIMIT 1`
  );
  await sql(
    `INSERT INTO attempts (user_id, question_id, selected_option, is_correct, source)
     SELECT '${user.id}', id, 'a', row_number() OVER () = 1, 'practice'
     FROM (SELECT id FROM questions WHERE topic_id = '${topic!.id}' AND status = 'published' LIMIT 6) q`
  );
  await login(page, user, '/progress');
  await expect(page.getByText('৫টি প্রশ্ন এখনো আয়ত্তে আসেনি', { exact: false })).toBeVisible();
  await expect(page.getByText('দুর্বল, ১৭%')).toBeVisible();
  await page.getByRole('link', { name: '১০ দিনের ফোকাস প্ল্যান' }).click();
  await expect(page.getByLabel(topic!.name_bn)).toBeChecked();
});

test('feedback from any page reaches the admins', async ({ page, browser }) => {
  const message = `মতামত ${randomUUID()}`;
  await login(page, await createUser(), '/practice');
  await page.getByRole('button', { name: 'মতামত দিন' }).click();
  await page.getByLabel(/কী সমস্যা পেলেন/).fill(message);
  await page.getByRole('button', { name: 'পাঠান' }).click();
  await expect(page.getByText('ধন্যবাদ, পেয়েছি।')).toBeVisible();

  const staff = await (await browser.newContext()).newPage();
  await login(staff, await createUser('admin'), '/admin/feedback');
  await expect(staff.getByText(message)).toBeVisible();
});

test('answers stay on the server until a question is answered', async ({ page }) => {
  const [topic] = await sql<{ topic_id: string }>(
    `SELECT topic_id FROM questions WHERE status = 'published' LIMIT 1`
  );
  const bodies: string[] = [];
  page.on('response', async (response) => {
    if (/list_practice_questions|learner_question_prompts/.test(response.url())) {
      bodies.push(await response.text().catch(() => ''));
    }
  });
  await login(page, await createUser(), `/practice/${topic!.topic_id}`);
  await expect(page.getByRole('article').first()).toBeVisible();
  expect(bodies.length).toBeGreaterThan(0);
  expect(bodies.join('')).not.toMatch(/correct_option|explanation/);

  const [question] = await sql<{ id: string; correct_option: OptionKey }>(
    `SELECT id, correct_option FROM questions WHERE topic_id = '${topic!.topic_id}'
     AND status = 'published' ORDER BY created_at, id LIMIT 1`
  );
  const card = page.getByRole('article').first();
  await card.getByRole('button', { name: new RegExp(`^${LETTER[question!.correct_option]}\\.`) }).click();
  await expect(card.getByText('সঠিক হয়েছে।')).toBeVisible();
});

test('the dashboard, the practice list and the test list say how much is done', async ({ page }) => {
  const user = await createUser();
  const [topic] = await sql<{ id: string }>(`SELECT id FROM topics WHERE name_bn = 'সন্ধি'`);
  await sql(`INSERT INTO attempts (user_id, question_id, selected_option, is_correct, source, created_at)
    SELECT '${user.id}', q.id, 'a', false, 'practice', now() - days * interval '2 days'
    FROM (SELECT id FROM questions WHERE topic_id = '${topic!.id}' ORDER BY id LIMIT 3) q,
         generate_series(0, 1) AS days`);

  await login(page, user);
  const totals = page.locator('dl', { hasText: 'মোট উত্তর' });
  await expect(totals).toContainText('আজ উত্তর৩টি');
  await expect(totals).toContainText('মোট উত্তর৬টি');
  await expect(totals).toContainText('আলাদা প্রশ্ন৩টি');

  await expect(page.getByText('আজ: ৩টি উত্তর, ০টি সঠিক (০%)')).toBeVisible();
  const days = page.getByRole('group', { name: 'প্রতিদিনের উত্তর' }).getByRole('button');
  await expect(days).toHaveCount(7);
  await days.nth(5).click();
  await expect(page.locator('p[aria-live]', { hasText: 'উত্তর দেননি' })).toBeVisible();
  await page.getByRole('button', { name: '৩০ দিন' }).click();
  await expect(days).toHaveCount(30);
  await days.nth(27).press('ArrowRight');
  await expect(days.nth(28)).toBeFocused();

  await page.goto('/practice');
  await page.locator('summary', { hasText: 'বাংলা ভাষা ও সাহিত্য' }).click();
  await expect(page.getByRole('link', { name: /^সন্ধি/ })).toContainText('৩৩টির মধ্যে ৩টি দিয়েছেন');

  await page.goto('/tests');
  await expect(page.getByText('এখনো কোনো টেস্ট দেননি।')).toBeVisible();
  await page.getByRole('button', { name: 'ঝটপট ১০টি প্রশ্ন' }).click();
  await page.getByRole('button', { name: /^খ\./ }).click();
  await page.getByRole('button', { name: 'জমা দিন' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'জমা দিন' }).click();
  await expect(page).toHaveURL(/result/);
  await page.goto('/tests');
  // A few real questions among the samples have another answer than "খ".
  const tests = page.locator('dl', { hasText: 'টেস্ট দিয়েছেন' });
  await expect(tests).toContainText('টেস্ট দিয়েছেন১টি');
  await expect(tests).toContainText('মোট প্রশ্ন১০টি');
  await expect(tests).toContainText(/গড়ে সঠিক(০|১০)%/);
  await expect(page.getByRole('link', { name: /সব বিষয়/ })).toContainText('অনুশীলন');
});
