import { cacheStore } from '../../core/cache/cache.js';
import { AppError } from '../../core/errors/AppError.js';
import { isStaffRole } from '../../shared/roles.js';
import { AuthRepository } from './auth.repository.js';
import type { ProfileDto, UpdateProfileInput } from './auth.types.js';

const PROFILE_TTL_SECONDS = 60;

export class AuthService {
  constructor(private readonly repository = new AuthRepository()) {}

  async getMyProfile(userId: string, accessToken: string): Promise<ProfileDto> {
    const cacheKey = `profile:${userId}`;
    const cached = await cacheStore.get<ProfileDto>(cacheKey);
    if (cached) {
      return cached;
    }

    const profile = await this.repository.getProfileByUserId(userId, accessToken);
    await cacheStore.set(cacheKey, profile, PROFILE_TTL_SECONDS);
    return profile;
  }

  async updateMyProfile(
    userId: string,
    accessToken: string,
    input: UpdateProfileInput
  ): Promise<ProfileDto> {
    const updated = await this.repository.updateOwnProfile(userId, accessToken, input);
    await cacheStore.del(`profile:${userId}`);
    return updated;
  }

  /** For good: the database removes everything that belongs to the account along with it. */
  async deleteMyAccount(userId: string, accessToken: string): Promise<void> {
    // Read fresh, not from the cache: someone may have become an editor a moment ago.
    const { role } = await this.repository.getProfileByUserId(userId, accessToken);
    if (isStaffRole(role)) {
      throw new AppError(
        'এডিটর বা অ্যাডমিনের অ্যাকাউন্ট এখান থেকে মোছা যায় না।',
        403,
        'FORBIDDEN'
      );
    }
    await this.repository.deleteUser(userId);
    await cacheStore.del(`profile:${userId}`);
  }
}
