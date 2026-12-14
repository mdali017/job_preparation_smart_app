import { describe, expect, it } from 'vitest';
import { isAdminRole, isStaffRole } from './roles.js';

describe('role helpers', () => {
  it('identifies editor and admin as staff roles', () => {
    expect(isStaffRole('editor')).toBe(true);
    expect(isStaffRole('admin')).toBe(true);
    expect(isStaffRole('learner')).toBe(false);
    expect(isStaffRole(null)).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
  });

  it('identifies only admin as admin role', () => {
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('editor')).toBe(false);
    expect(isAdminRole('learner')).toBe(false);
  });
});
