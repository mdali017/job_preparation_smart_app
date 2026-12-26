import { describe, expect, it, vi } from 'vitest';
import type { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

const serviceFor = (role: string) => {
  const deleteUser = vi.fn(async () => undefined);
  const repository = { getProfileByUserId: async () => ({ role }), deleteUser };
  return { service: new AuthService(repository as unknown as AuthRepository), deleteUser };
};

describe('deleting an account', () => {
  it('removes a learner', async () => {
    const { service, deleteUser } = serviceFor('learner');
    await service.deleteMyAccount('me', 'token');
    expect(deleteUser).toHaveBeenCalledWith('me');
  });

  it.each(['editor', 'admin'])('refuses an %s, so that nobody is locked out', async (role) => {
    const { service, deleteUser } = serviceFor(role);
    await expect(service.deleteMyAccount('me', 'token')).rejects.toMatchObject({ statusCode: 403 });
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
