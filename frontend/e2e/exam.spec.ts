import { expect, test, type Page } from '@playwright/test';
import { createUser, LETTER, login, option, sql, type OptionKey } from './support/helpers';

const clock = async (page: Page) => {
  const text = (await page.getByRole('timer').innerText()).replace(/[০-৯]/g, (d) =>
    String(d.charCodeAt(0) - 0x09e6)
  );
  return text.trim().split(':').reduce((total, part) => total * 60 + Number(part), 0);
};

async function startExam(page: Page, count: number): Promise<string> {
  await page.getByRole('button', { name: 'বিষয় বেছে' }).click();
  await page.getByLabel(/বাংলা ভাষা ও সাহিত্য/).check();
  await page.getByLabel('কয়টি প্রশ্ন (সর্বোচ্চ ২০০)').fill(String(count));
  await page.getByLabel('ভুল উত্তরে কাটা যাবে').selectOption('0.5');
  await page.getByRole('button', { name: 'টেস্ট শুরু করুন' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  return /tests\/([0-9a-f-]+)\/run/.exec(page.url())![1]!;
}

const answersOf = (testId: string) =>
  sql<{ order_no: number; answer: OptionKey; selected_option: OptionKey | null }>(
    `SELECT order_no, question_snapshot ->> 'correct_option' AS answer, selected_option
     FROM test_questions WHERE test_id = '${testId}' ORDER BY order_no`
  );

const next = (page: Page) => page.getByRole('button', { name: 'পরের' }).click();

test('an exam survives a reload and is scored with negative marking', async ({ page }) => {
  await login(page, await createUser(), '/tests/new');
  const testId = await startExam(page, 25);
  const key = await answersOf(testId);

  // Six right, three wrong, the rest left out.
  for (const [index, { answer }] of key.slice(0, 9).entries()) {
    await expect(page.getByRole('article')).toContainText(`${'০১২৩৪৫৬৭৮৯'[index + 1]}.`);
    const choice = index < 6 ? answer : answer === 'a' ? 'b' : 'a';
    await option(page, LETTER[choice]).click();
    await expect(option(page, LETTER[choice])).toHaveAttribute('aria-pressed', 'true');
    await next(page);
  }
  await page.getByRole('button', { name: 'পরে দেখব' }).click();
  await expect(page.getByText(/সঠিক হয়েছে|ভুল হয়েছে/)).toHaveCount(0);
  await expect.poll(async () => (await answersOf(testId)).filter((q) => q.selected_option).length).toBe(9);

  const before = await clock(page);
  await page.reload();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByText('৯/২৫')).toBeVisible();
  await expect(page.getByRole('button', { name: 'চিহ্ন তুলে দিন' })).toBeVisible();
  expect(await clock(page)).toBeLessThanOrEqual(before);
  expect(await clock(page)).toBeGreaterThan(before - 40);

  await page.getByRole('button', { name: 'জমা দিন' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('১৬');
  await dialog.getByRole('button', { name: 'জমা দিন' }).click();

  await expect(page).toHaveURL(/result/);
  await expect(page.getByText('৪.৫', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ভুল (৩)' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.reload();
  await expect(page.getByText('৪.৫', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'ভুল প্রশ্ন নিয়ে নতুন টেস্ট' }).click();
  await expect(page.getByText('০/৩')).toBeVisible();
});

test('answers given offline are kept and sent later', async ({ page, context }) => {
  await login(page, await createUser(), '/tests/new');
  const testId = await startExam(page, 10);
  await expect(page.getByRole('article')).toBeVisible();

  await context.setOffline(true);
  for (let i = 0; i < 5; i += 1) {
    await option(page, 'ক').click();
    await next(page);
  }
  await expect(page.getByText('অফলাইন, উত্তর সংরক্ষিত আছে')).toBeVisible();
  expect((await answersOf(testId)).every((q) => q.selected_option === null)).toBe(true);

  await context.setOffline(false);
  await expect(page.getByText('অফলাইন, উত্তর সংরক্ষিত আছে')).toHaveCount(0);
  await expect.poll(async () => (await answersOf(testId)).filter((q) => q.selected_option).length).toBe(5);
});

test('an exam ends by itself when the time is up', async ({ page }) => {
  await login(page, await createUser(), '/tests/new');
  const testId = await startExam(page, 5);
  await option(page, 'খ').click();
  await expect.poll(async () => (await answersOf(testId))[0]!.selected_option).toBe('b');
  await sql(`UPDATE tests SET ends_at = now() + interval '6 seconds' WHERE id = '${testId}'`);
  await page.reload();
  await expect(page).toHaveURL(/result/, { timeout: 25_000 });
  const [row] = await sql(`SELECT status FROM tests WHERE id = '${testId}'`);
  expect(row).toEqual({ status: 'expired' });
});

test('practice mode shows each answer at once', async ({ page }) => {
  await login(page, await createUser(), '/tests');
  await page.getByRole('button', { name: 'ঝটপট ১০টি প্রশ্ন' }).click();
  await expect(page).toHaveURL(/run/);
  await option(page, 'ক').click();
  await expect(page.getByText(/^(সঠিক|ভুল) হয়েছে।/)).toBeVisible();
  await expect(option(page, 'খ')).toBeDisabled();
  await next(page);
  await expect(page.getByText(/^(সঠিক|ভুল) হয়েছে।/)).toHaveCount(0);
});

test('a big exam loads its questions in parts', async ({ page }) => {
  const asked: number[] = [];
  page.on('request', (request) => {
    if (request.url().includes('get_test_questions')) {
      asked.push((request.postDataJSON() as { p_numbers: number[] }).p_numbers.length);
    }
  });
  await login(page, await createUser(), '/tests/new');
  await page.getByRole('button', { name: 'বিষয় বেছে' }).click();
  for (const subject of [/বাংলা ভাষা/, /ইংরেজি/, /গাণিতিক/]) await page.getByLabel(subject).check();
  await page.getByRole('button', { name: '২০০', exact: true }).click();
  await page.getByRole('button', { name: 'টেস্ট শুরু করুন' }).click();
  await expect(page.getByText('০/২০০')).toBeVisible();
  await expect(page.getByRole('article')).toBeVisible();
  if (test.info().project.name === 'mobile') await page.getByRole('button', { name: 'তালিকা' }).click();
  await page.getByRole('button', { name: /^প্রশ্ন ১৮০,/ }).click();
  await expect(page.getByRole('article')).toContainText('১৮০.');
  expect(Math.max(...asked)).toBeLessThanOrEqual(25);
});
