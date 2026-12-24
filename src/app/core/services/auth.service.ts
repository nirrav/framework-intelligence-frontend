import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { FieApiError } from '../interceptors/api-error.interceptor';
import {
  ChangePasswordRequest,
  CsrfResponse,
  LoginRequest,
  LogoutResponse,
  SessionStatusResponse,
  UserProfileResponse,
  UserRole,
  normalizeUserRole,
  resolveHomeRouteForRole,
} from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly userSignal = signal<UserProfileResponse | null>(null);
  private readonly sessionSignal = signal<SessionStatusResponse | null>(null);
  private readonly initializedSignal = signal(false);

  readonly user = this.userSignal.asReadonly();
  readonly session = this.sessionSignal.asReadonly();
  readonly expiresAt = computed(
    () => this.sessionSignal()?.expiresAt ?? this.userSignal()?.sessionExpiresAt ?? null,
  );
  readonly initialized = this.initializedSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);
  readonly role = computed<UserRole | null>(() => this.userSignal()?.role ?? null);
  readonly mustChangePassword = computed(() => Boolean(this.userSignal()?.mustChangePassword));

  ensureCsrfToken(): Observable<CsrfResponse> {
    return this.http.get<CsrfResponse>(API_CONFIG.endpoints.auth.csrf, {
      withCredentials: true,
    });
  }

  /**
   * Authenticates using only credentials accepted by the backend (`usernameOrEmail`, `password`).
   * Validates that the backend returns a supported authoritative role before accepting the session.
   */
  login(usernameOrEmail: string, password: string): Observable<UserProfileResponse> {
    const payload: LoginRequest = { usernameOrEmail, password };
    return this.ensureCsrfToken().pipe(
      switchMap(() =>
        this.http.post<UserProfileResponse>(API_CONFIG.endpoints.auth.login, payload, {
          withCredentials: true,
        }),
      ),
      switchMap((profile) => {
        const rawRole: unknown = profile?.role;
        if (rawRole === undefined || rawRole === null || rawRole === '') {
          return this.logout().pipe(
            switchMap(() =>
              throwError(
                () =>
                  new FieApiError({
                    status: 500,
                    code: 'MISSING_ROLE',
                    message:
                      'Authentication succeeded, but the server response did not include an account role.',
                    details: [],
                  }),
              ),
            ),
          );
        }

        const normalizedRole = normalizeUserRole(rawRole);
        if (!normalizedRole) {
          return this.logout().pipe(
            switchMap(() =>
              throwError(
                () =>
                  new FieApiError({
                    status: 403,
                    code: 'UNSUPPORTED_ROLE',
                    message: `Your account role ("${String(rawRole)}") is not supported in this application.`,
                    details: [],
                  }),
              ),
            ),
          );
        }

        const normalizedProfile: UserProfileResponse = {
          ...profile,
          role: normalizedRole,
        };
        this.userSignal.set(normalizedProfile);
        this.initializedSignal.set(true);
        return this.refreshSessionStatus().pipe(
          map(() => normalizedProfile),
          catchError(() => of(normalizedProfile)),
        );
      }),
    );
  }

  restoreSession(): Observable<UserProfileResponse | null> {
    if (this.initializedSignal() && this.userSignal()) {
      return of(this.userSignal());
    }
    return this.ensureCsrfToken().pipe(
      catchError(() => of(null)),
      switchMap(() =>
        this.http
          .get<UserProfileResponse>(API_CONFIG.endpoints.auth.me, {
            withCredentials: true,
          })
          .pipe(
            switchMap((profile) => {
              const normalizedRole = normalizeUserRole(profile?.role);
              if (!normalizedRole) {
                this.clearLocalState();
                this.initializedSignal.set(true);
                return of(null);
              }
              const normalizedProfile: UserProfileResponse = {
                ...profile,
                role: normalizedRole,
              };
              this.userSignal.set(normalizedProfile);
              this.initializedSignal.set(true);
              return this.refreshSessionStatus().pipe(
                map(() => normalizedProfile),
                catchError(() => of(normalizedProfile)),
              );
            }),
            catchError(() => {
              this.clearLocalState();
              this.initializedSignal.set(true);
              return of(null);
            }),
          ),
      ),
    );
  }

  refreshSessionStatus(): Observable<SessionStatusResponse> {
    return this.http
      .get<SessionStatusResponse>(API_CONFIG.endpoints.auth.session, {
        withCredentials: true,
      })
      .pipe(
        tap((status) => {
          const normalizedRole = normalizeUserRole(status?.role);
          if (normalizedRole) {
            this.sessionSignal.set({ ...status, role: normalizedRole });
          } else {
            this.sessionSignal.set(status);
          }
        }),
      );
  }

  changePassword(
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ): Observable<UserProfileResponse> {
    const payload: ChangePasswordRequest = { currentPassword, newPassword, confirmPassword };
    return this.ensureCsrfToken().pipe(
      switchMap(() =>
        this.http.post<UserProfileResponse>(API_CONFIG.endpoints.auth.changePassword, payload, {
          withCredentials: true,
        }),
      ),
      switchMap((profile) => {
        const normalizedRole = normalizeUserRole(profile?.role) ?? this.role();
        const updated: UserProfileResponse = {
          ...profile,
          role: normalizedRole as UserRole,
          mustChangePassword: Boolean(profile.mustChangePassword),
        };
        this.userSignal.set(updated);
        this.initializedSignal.set(true);
        return this.refreshSessionStatus().pipe(
          map(() => updated),
          catchError(() => of(updated)),
        );
      }),
    );
  }

  logout(): Observable<LogoutResponse | null> {
    return this.ensureCsrfToken().pipe(
      catchError(() => of(null)),
      switchMap(() =>
        this.http
          .post<LogoutResponse>(API_CONFIG.endpoints.auth.logout, {}, { withCredentials: true })
          .pipe(
            tap(() => this.clearLocalState()),
            catchError(() => {
              this.clearLocalState();
              return of(null);
            }),
          ),
      ),
    );
  }

  handleSessionExpired(): void {
    this.clearLocalState();
  }

  homeRouteForRole(role: UserRole | null | undefined): string | null {
    return resolveHomeRouteForRole(role);
  }

  private clearLocalState(): void {
    this.userSignal.set(null);
    this.sessionSignal.set(null);
  }
}
