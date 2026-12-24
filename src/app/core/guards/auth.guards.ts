import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { UserRole, normalizeUserRole } from '../models/auth.models';
import { AuthService } from '../services/auth.service';

function createRoleGuard(allowedRoles: readonly UserRole[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.restoreSession().pipe(
      map((user) => {
        if (!user) {
          return router.createUrlTree(['/login']);
        }
        if (user.mustChangePassword) {
          return router.createUrlTree(['/change-password']);
        }
        const role = normalizeUserRole(user.role);
        if (!role) {
          return router.createUrlTree(['/login']);
        }
        if (allowedRoles.includes(role)) {
          return true;
        }
        const fallback = auth.homeRouteForRole(role);
        return router.createUrlTree([fallback ?? '/login']);
      }),
    );
  };
}

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user || !normalizeUserRole(user.role)) {
        return router.createUrlTree(['/login']);
      }
      if (user.mustChangePassword) {
        return router.createUrlTree(['/change-password']);
      }
      return true;
    }),
  );
};

export const mustChangePasswordGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user) {
        return router.createUrlTree(['/login']);
      }
      if (user.mustChangePassword) {
        return true;
      }
      const role = normalizeUserRole(user.role);
      const target = auth.homeRouteForRole(role);
      return target ? router.createUrlTree([target]) : router.createUrlTree(['/login']);
    }),
  );
};

export const trainerGuard: CanActivateFn = createRoleGuard(['TRAINER']);

export const learnerGuard: CanActivateFn = createRoleGuard(['LEARNER']);

export const developerGuard: CanActivateFn = createRoleGuard(['DEVELOPER']);

export const debugSimAccessGuard: CanActivateFn = createRoleGuard(['TRAINER', 'LEARNER']);

export const loginRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user) {
        return true;
      }
      if (user.mustChangePassword) {
        return router.createUrlTree(['/change-password']);
      }
      const role = normalizeUserRole(user.role);
      const target = auth.homeRouteForRole(role);
      return target ? router.createUrlTree([target]) : true;
    }),
  );
};
