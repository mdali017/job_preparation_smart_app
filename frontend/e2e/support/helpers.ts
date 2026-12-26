import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

const SUPABASE = 'http://localhost:54399';
const PASSWORD = 'e2e-password';

/** Runs SQL as the database owner, to look behind the screen or to move time. */
export async function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const response = await fetch(`${SUPABASE}/test/sql`, { method: 'POST', body: query });
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as T[];
}

export interface TestUser {
  id: string;
  email: string;
}

/** A fresh account per test, so that tests never see each other's answers. */
export async function createUser(role: 'learner' | 'admin' = 'learner'): Promise<TestUser> {
  const email = `${role}-${randomUUID()}@e2e.test`;
  const response = await fetch(`${SUPABASE}/test/users`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, name: 'পরীক্ষার্থী', role }),
  });
  return { id: ((await response.json()) as { id: string }).id, email };
}

export async function login(page: Page, user: TestUser, next = '/dashboard'): Promise<void> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('ইমেইল ঠিকানা').fill(user.email);
  await page.getByLabel('পাসওয়ার্ড').fill(PASSWORD);
  await page.getByRole('button', { name: 'লগইন করুন' }).click();
  await expect(page).toHaveURL(new RegExp(next.replace(/[?].*$/, '')));
}

/** The link in the last "forgot password" mail to this address, or null without one. */
export async function recoveryLink(email: string): Promise<string | null> {
  const response = await fetch(`${SUPABASE}/test/recovery-link?email=${encodeURIComponent(email)}`);
  return ((await response.json()) as { link: string | null }).link;
}

export const option = (page: Page, letter: 'ক' | 'খ' | 'গ' | 'ঘ') =>
  page.getByRole('button', { name: new RegExp(`^${letter}\\.`) });

export const LETTER = { a: 'ক', b: 'খ', c: 'গ', d: 'ঘ' } as const;
export type OptionKey = keyof typeof LETTER;

export { PASSWORD };
