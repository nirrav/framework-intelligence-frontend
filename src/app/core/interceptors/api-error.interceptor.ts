import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { ApiErrorResponse } from '../models/api.models';
import { AuthService } from '../services/auth.service';

export class FieApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown[];
  readonly timestamp?: string;

  constructor(payload: ApiErrorResponse) {
    super(payload.message);
    this.name = 'FieApiError';
    this.status = payload.status;
    this.code = payload.code;
    this.details = payload.details ?? [];
    this.timestamp = payload.timestamp;
  }
}

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  const router = inject(Router);

  let outgoing = req;
  if (req.url.startsWith('/api/')) {
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
    const xsrfToken = isMutating ? readCookie('XSRF-TOKEN') : null;
    outgoing = req.clone({
      withCredentials: true,
      setHeaders: xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {},
    });
  }

  return next(outgoing).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0) {
        return throwError(
          () =>
            new FieApiError({
              status: 0,
              code: 'BACKEND_UNREACHABLE',
              message:
                'Cannot reach the FIE backend server at http://localhost:8080. Make sure the Spring Boot application is running.',
              details: [],
            }),
        );
      }

      const isAuthCheckEndpoint =
        req.url.startsWith(API_CONFIG.endpoints.auth.csrf) ||
        req.url.startsWith(API_CONFIG.endpoints.auth.login) ||
        req.url.startsWith(API_CONFIG.endpoints.auth.me) ||
        req.url.startsWith(API_CONFIG.endpoints.auth.session) ||
        req.url.startsWith(API_CONFIG.endpoints.auth.logout) ||
        req.url.startsWith(API_CONFIG.endpoints.auth.changePassword);

      if (error.status === 401 && !isAuthCheckEndpoint) {
        const auth = injector.get(AuthService);
        auth.handleSessionExpired();
        void router.navigate(['/login'], { queryParams: { reason: 'expired' } });
      }

      const rawBody = error.error;
      if (
        error.status === 403 &&
        rawBody &&
        typeof rawBody === 'object' &&
        'code' in rawBody &&
        (rawBody as { code?: unknown }).code === 'PASSWORD_CHANGE_REQUIRED'
      ) {
        void router.navigateByUrl('/change-password');
      }

      const body = error.error;
      if (body && typeof body === 'object' && 'message' in body && 'code' in body) {
        const apiBody = body as Partial<ApiErrorResponse> & { diagnostics?: unknown[] };
        const details = Array.isArray(apiBody.details)
          ? apiBody.details
          : Array.isArray(apiBody.diagnostics)
            ? apiBody.diagnostics
            : [];
        return throwError(
          () =>
            new FieApiError({
              status: apiBody.status ?? error.status,
              code: apiBody.code ?? `HTTP_${error.status}`,
              message: apiBody.message ?? error.message ?? 'Request failed.',
              details,
              timestamp: apiBody.timestamp,
            }),
        );
      }

      if (
        body &&
        typeof body === 'object' &&
        'message' in body &&
        ('error' in body || 'errors' in body)
      ) {
        const dsBody = body as {
          status?: number;
          error?: string;
          message?: string;
          errors?: unknown[];
          timestamp?: string;
        };
        return throwError(
          () =>
            new FieApiError({
              status: dsBody.status ?? error.status,
              code: dsBody.error ?? `HTTP_${error.status}`,
              message: dsBody.message ?? error.message ?? 'Request failed.',
              details: Array.isArray(dsBody.errors) ? dsBody.errors : [],
              timestamp: dsBody.timestamp,
            }),
        );
      }

      return throwError(
        () =>
          new FieApiError({
            status: error.status,
            code: `HTTP_${error.status}`,
            message: error.statusText || 'Unexpected server error.',
            details: [],
          }),
      );
    }),
  );
};
