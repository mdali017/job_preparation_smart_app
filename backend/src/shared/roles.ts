export const USER_ROLES = ['learner', 'editor', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: readonly UserRole[] = ['editor', 'admin'];

export function isStaffRole(role: string | null | undefined): role is 'editor' | 'admin' {
  return role === 'editor' || role === 'admin';
}

export function isAdminRole(role: string | null | undefined): role is 'admin' {
  return role === 'admin';
}
