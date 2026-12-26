import type { UserRole } from '@/types/database.types';

const PROTECTED_LEARNER_PREFIXES = [
  '/dashboard',
  '/onboarding',
  '/practice',
  '/tasks',
  '/plans',
  '/tests',
  '/articles',
  '/progress',
  '/settings',
  '/reset-password',
] as const;

const INSIDE = 'http://inside.invalid';

export function isProtectedAppRoute(pathname: string): boolean {
  return PROTECTED_LEARNER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function canAccessAdminRoute(role: UserRole | string | null | undefined): boolean {
  return role === 'editor' || role === 'admin';
}

export function canManageRoles(role: UserRole | string | null | undefined): boolean {
  return role === 'admin';
}

/**
 * Sanitizes redirect query parameter (`next`) to prevent open-redirect attacks.
 */
export function getSafeRedirectPath(nextPath: string | null | undefined, fallback = '/dashboard'): string {
  const path = nextPath?.trim() ?? '';
  // Browsers drop tabs and line breaks, which would turn "/<tab>/evil.com" into "//evil.com".
  if (!path.startsWith('/') || /[\u0000-\u001f\\]/.test(path)) return fallback;
  // The browser's own reading decides: whatever leaves this site is refused.
  return URL.canParse(path, INSIDE) && new URL(path, INSIDE).origin === INSIDE ? path : fallback;
}
