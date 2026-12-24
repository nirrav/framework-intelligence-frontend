import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { UserRole } from '../models/auth.models';
import {
  BulkCreateUsersResponse,
  BulkUserRowRequest,
  BulkValidationResponse,
  CreateUserRequest,
  TrainerUserView,
  UserPageResponse,
  UserSearchParams,
} from '../models/user-management.models';

@Injectable({ providedIn: 'root' })
export class TrainerUserApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoints = API_CONFIG.endpoints.trainerUsers;

  listUsers(params?: UserSearchParams): Observable<UserPageResponse> {
    let httpParams = new HttpParams();
    if (params?.search && params.search.trim()) {
      httpParams = httpParams.set('search', params.search.trim());
    }
    if (params?.role && params.role !== 'ALL') {
      httpParams = httpParams.set('role', params.role);
    }
    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.sortBy) {
      httpParams = httpParams.set('sortBy', params.sortBy);
    }
    if (params?.sortDir) {
      httpParams = httpParams.set('sortDir', params.sortDir);
    }
    if (typeof params?.page === 'number') {
      httpParams = httpParams.set('page', params.page);
    }
    if (typeof params?.size === 'number') {
      httpParams = httpParams.set('size', params.size);
    }
    return this.http.get<UserPageResponse>(this.endpoints.base, { params: httpParams });
  }

  createUser(payload: CreateUserRequest): Observable<TrainerUserView> {
    return this.http.post<TrainerUserView>(this.endpoints.base, payload);
  }

  validateBulk(users: BulkUserRowRequest[]): Observable<BulkValidationResponse> {
    return this.http.post<BulkValidationResponse>(this.endpoints.bulkValidate, { users });
  }

  createUsersBulk(users: BulkUserRowRequest[]): Observable<BulkCreateUsersResponse> {
    return this.http.post<BulkCreateUsersResponse>(this.endpoints.bulk, { users });
  }

  updateRole(userId: string, role: UserRole): Observable<TrainerUserView> {
    return this.http.patch<TrainerUserView>(
      `${this.endpoints.base}/${encodeURIComponent(userId)}/role`,
      { role },
    );
  }

  updateStatus(userId: string, enabled: boolean): Observable<TrainerUserView> {
    return this.http.patch<TrainerUserView>(
      `${this.endpoints.base}/${encodeURIComponent(userId)}/status`,
      { enabled },
    );
  }
}
