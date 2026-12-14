import type { UserRole } from '../../shared/roles.js';

export interface ProfileDto {
  id: string;
  full_name: string | null;
  role: UserRole;
  target_exam: string | null;
  exam_date: string | null;
  daily_goal: number;
  created_at: string;
  updated_at: string;
}

export interface UpdateProfileInput {
  full_name?: string | null;
  target_exam?: string | null;
  exam_date?: string | null;
  daily_goal?: number;
}
