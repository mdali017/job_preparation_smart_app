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
] as const;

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
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
