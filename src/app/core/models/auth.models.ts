export type UserRole = 'TRAINER' | 'LEARNER' | 'DEVELOPER';

export const SUPPORTED_ROLES: readonly UserRole[] = ['TRAINER', 'LEARNER', 'DEVELOPER'];

/**
 * Single centralized role normalization utility.
 * Handles string values, surrounding whitespace, lowercase/mixed-case, optional `ROLE_` prefix,
 * and nested objects exposing `role`, `name`, or `authority`.
 * Returns `null` for missing or unsupported roles — never defaults to `LEARNER`.
 */
export function normalizeUserRole(value: unknown): UserRole | null {
  let raw: unknown = value;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    raw = obj['role'] ?? obj['name'] ?? obj['authority'] ?? null;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw.trim().toUpperCase().replace(/^ROLE_/, '');
  if (SUPPORTED_ROLES.includes(cleaned as UserRole)) {
    return cleaned as UserRole;
  }
  return null;
}

export function isSupportedUserRole(value: unknown): value is UserRole {
  return normalizeUserRole(value) !== null;
}

export function resolveHomeRouteForRole(role: UserRole | null | undefined): string | null {
  switch (role) {
    case 'TRAINER':
      return '/trainer/dashboard';
    case 'LEARNER':
      return '/learner/dashboard';
    case 'DEVELOPER':
      return '/developer/dashboard';
    default:
      return null;
  }
}

export function roleDisplayLabel(role: UserRole | null | undefined): string {
  switch (role) {
    case 'TRAINER':
      return 'Trainer';
    case 'LEARNER':
      return 'Learner';
    case 'DEVELOPER':
      return 'Developer';
    default:
      return '';
  }
}

export interface UserProfileResponse {
  id: string;
  username: string;
  email: string;
  displayName?: string | null;
  role: UserRole;
  permissions: string[];
  enabled: boolean;
  mustChangePassword?: boolean;
  authenticated?: boolean;
  sessionExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionStatusResponse {
  valid: boolean;
  username: string;
  role: UserRole;
  permissions: string[];
  mustChangePassword?: boolean;
  expiresAt?: string | null;
  maxInactiveIntervalSeconds: number;
}

export interface CsrfResponse {
  headerName: string;
  parameterName: string;
}

export interface LoginRequest {
  usernameOrEmail: string;
  password: string;
}

export interface LogoutResponse {
  loggedOut: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}
