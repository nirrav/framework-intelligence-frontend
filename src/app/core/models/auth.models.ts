export type UserRole = 'TRAINER' | 'LEARNER' | 'DEVELOPER';

export const SUPPORTED_ROLES: readonly UserRole[] = ['TRAINER', 'LEARNER', 'DEVELOPER'];

export function isSupportedUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && SUPPORTED_ROLES.includes(value as UserRole);
}

export interface UserProfileResponse {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  permissions: string[];
  enabled: boolean;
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

export interface KnowledgeBaseValidationResponse {
  valid: boolean;
  format: string;
  id?: string | null;
  name?: string | null;
  componentsCount: number;
  relationshipsCount: number;
  rulesCount: number;
  verified: boolean;
  errors: unknown[];
  warnings: unknown[];
}
