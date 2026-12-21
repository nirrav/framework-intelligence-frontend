import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => (user ? true : router.createUrlTree(['/login']))),
  );
};

export const trainerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user) {
        return router.createUrlTree(['/login']);
      }
      if (user.role === 'TRAINER') {
        return true;
      }
      const fallback = auth.homeRouteForRole(user.role);
      return router.createUrlTree([fallback ?? '/login']);
    }),
  );
};

export const learnerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user) {
        return router.createUrlTree(['/login']);
      }
      if (user.role === 'LEARNER' || user.role === 'DEVELOPER') {
        return true;
      }
      const fallback = auth.homeRouteForRole(user.role);
      return router.createUrlTree([fallback ?? '/login']);
    }),
  );
};

export const loginRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map((user) => {
      if (!user) {
        return true;
      }
      const target = auth.homeRouteForRole(user.role);
      return target ? router.createUrlTree([target]) : true;
    }),
  );
};
