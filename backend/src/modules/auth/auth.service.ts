import { cacheStore } from '../../core/cache/cache.js';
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
}
