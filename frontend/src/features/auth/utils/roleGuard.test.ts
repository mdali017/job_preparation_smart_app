import { describe, expect, it } from 'vitest';
import {
  canAccessAdminRoute,
  canManageRoles,
  getSafeRedirectPath,
  isProtectedAppRoute,
} from './roleGuard';

describe('roleGuard', () => {
  it('allows only editor and admin roles on /admin routes', () => {
    expect(canAccessAdminRoute('admin')).toBe(true);
    expect(canAccessAdminRoute('editor')).toBe(true);
    expect(canAccessAdminRoute('learner')).toBe(false);
    expect(canAccessAdminRoute(null)).toBe(false);
    expect(canAccessAdminRoute(undefined)).toBe(false);
    expect(canAccessAdminRoute('unknown')).toBe(false);
  });

  it('allows only admin role to manage roles', () => {
    expect(canManageRoles('admin')).toBe(true);
    expect(canManageRoles('editor')).toBe(false);
    expect(canManageRoles('learner')).toBe(false);
  });

  it('identifies protected learner routes accurately', () => {
    expect(isProtectedAppRoute('/dashboard')).toBe(true);
    expect(isProtectedAppRoute('/practice/123')).toBe(true);
    expect(isProtectedAppRoute('/tests/abc/run')).toBe(true);
    expect(isProtectedAppRoute('/')).toBe(false);
    expect(isProtectedAppRoute('/login')).toBe(false);
    expect(isProtectedAppRoute('/signup')).toBe(false);
    expect(isProtectedAppRoute('/api/health')).toBe(false);
  });

  it('sanitizes next redirect path against open redirects', () => {
    expect(getSafeRedirectPath('/dashboard')).toBe('/dashboard');
    expect(getSafeRedirectPath('/admin/questions')).toBe('/admin/questions');
    expect(getSafeRedirectPath('https://evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('//evil.com')).toBe('/dashboard');
    expect(getSafeRedirectPath('/\\evil')).toBe('/dashboard');
    for (const hidden of ['/\t/evil.com', '/\n/evil.com', '/\r//evil.com', ' //evil.com', 'javascript:alert(1)']) {
      expect(getSafeRedirectPath(hidden)).toBe('/dashboard');
    }
    expect(getSafeRedirectPath('/practice?subject=1#top')).toBe('/practice?subject=1#top');
    expect(getSafeRedirectPath(null)).toBe('/dashboard');
  });
});
