import { UserRole } from "@prisma/client";

import { CATEGORY_REVIEWER_ENV_KEYS } from "@/lib/constants";

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  profileId: string | null;
  name?: string | null;
};

function parseEmailList(value?: string) {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

const allowedReviewerEmailsByCategory = Object.fromEntries(
  Object.entries(CATEGORY_REVIEWER_ENV_KEYS).map(([categoryKey, envKey]) => [
    categoryKey,
    parseEmailList(process.env[envKey]),
  ]),
) as Record<string, string[]>;

export function canViewProfile(user: SessionUser, profileId: string) {
  if (user.role === UserRole.OWNER || user.role === UserRole.ADMIN) {
    return true;
  }

  return user.profileId === profileId;
}

export function canSubmitCheckin(
  user: SessionUser,
  profileId: string,
  taskInstanceId?: string,
) {
  if (user.role === UserRole.OWNER || user.role === UserRole.ADMIN) {
    return true;
  }

  if (user.role !== UserRole.CHILD) {
    return false;
  }

  if (!user.profileId || user.profileId !== profileId) {
    return false;
  }

  return Boolean(taskInstanceId);
}

export function canReviewCheckin(
  user: SessionUser,
  _profileId: string,
  categoryKey: string,
) {
  if (user.role === UserRole.OWNER || user.role === UserRole.ADMIN) {
    return true;
  }

  if (user.role !== UserRole.EDITOR) {
    return false;
  }

  if (!user.email) {
    return false;
  }

  const allowedEmails = allowedReviewerEmailsByCategory[categoryKey] ?? [];
  return allowedEmails.includes(user.email.toLowerCase());
}
