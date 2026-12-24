import { UserRole } from './auth.models';

export interface TrainerUserView {
  id: string;
  username: string;
  email: string;
  displayName?: string | null;
  role: UserRole;
  enabled: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPageResponse {
  content: TrainerUserView[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  sortBy: string;
  sortDir: string;
}

export interface UserSearchParams {
  search?: string;
  role?: string;
  status?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export interface CreateUserRequest {
  email: string;
  role: UserRole;
  displayName?: string | null;
}

export interface BulkUserRowRequest {
  email: string;
  role: UserRole;
  displayName?: string | null;
}

export type BulkUserStatus = 'CREATED' | 'ALREADY_EXISTS' | 'INVALID' | 'FAILED';

export interface BulkUserResultItem {
  email: string;
  username?: string | null;
  role?: string | null;
  status: BulkUserStatus;
  mustChangePassword?: boolean | null;
  message?: string | null;
  userId?: string | null;
}

export interface BulkCreateUsersResponse {
  totalRequested: number;
  created: number;
  skipped: number;
  failed: number;
  results: BulkUserResultItem[];
}

export interface BulkValidationRow {
  index: number;
  email: string;
  role: string;
  generatedUsername: string;
  valid: boolean;
  usernameCollision: boolean;
  status: string;
  message: string;
}

export interface BulkValidationResponse {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  rows: BulkValidationRow[];
}
