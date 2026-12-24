import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { UserProfileResponse, UserRole } from '../models/auth.models';
import {
  debugSimAccessGuard,
  developerGuard,
  learnerGuard,
  loginRedirectGuard,
  mustChangePasswordGuard,
  trainerGuard,
} from './auth.guards';

async function runGuard(
  guard: typeof trainerGuard,
): Promise<boolean | UrlTree> {
  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  if (isObservable(result)) {
    return firstValueFrom(result) as Promise<boolean | UrlTree>;
  }
  return result as boolean | UrlTree;
}

function makeProfile(role: UserRole, mustChangePassword = false): UserProfileResponse {
  return {
    id: 'usr-1',
    username: role.toLowerCase(),
    email: `${role.toLowerCase()}@local.fie`,
    role,
    permissions: [],
    enabled: true,
    mustChangePassword,
    authenticated: true,
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
  };
}

describe('Auth route guards', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushRestore(profile: UserProfileResponse | null): void {
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    const meReq = httpMock.expectOne(API_CONFIG.endpoints.auth.me);
    if (profile) {
      meReq.flush(profile);
      httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
        valid: true,
        username: profile.username,
        role: profile.role,
        permissions: [],
        maxInactiveIntervalSeconds: 1800,
      });
    } else {
      meReq.flush({ status: 401, code: 'UNAUTHENTICATED', message: 'Not authenticated' }, { status: 401, statusText: 'Unauthorized' });
    }
  }

  it('redirects unauthenticated users to /login from protected routes', async () => {
    const promise = runGuard(trainerGuard);
    flushRestore(null);
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('blocks LEARNER from trainer routes and redirects to /learner/dashboard', async () => {
    const promise = runGuard(trainerGuard);
    flushRestore(makeProfile('LEARNER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/learner/dashboard');
  });

  it('blocks DEVELOPER from trainer routes and redirects to /developer/dashboard', async () => {
    const promise = runGuard(trainerGuard);
    flushRestore(makeProfile('DEVELOPER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/developer/dashboard');
  });

  it('blocks DEVELOPER from learner routes and redirects to /developer/dashboard', async () => {
    const promise = runGuard(learnerGuard);
    flushRestore(makeProfile('DEVELOPER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/developer/dashboard');
  });

  it('blocks DEVELOPER from DebugSim routes and redirects to /developer/dashboard', async () => {
    const promise = runGuard(debugSimAccessGuard);
    flushRestore(makeProfile('DEVELOPER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/developer/dashboard');
  });

  it('allows DEVELOPER into developer routes', async () => {
    const devPromise = runGuard(developerGuard);
    flushRestore(makeProfile('DEVELOPER'));
    expect(await devPromise).toBe(true);
  });

  it('blocks LEARNER from developer routes and redirects to /learner/dashboard', async () => {
    const learnerPromise = runGuard(developerGuard);
    flushRestore(makeProfile('LEARNER'));
    const learnerResult = await learnerPromise;
    expect(learnerResult instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(learnerResult as UrlTree)).toBe('/learner/dashboard');
  });

  it('blocks TRAINER from developer routes and redirects to /trainer/dashboard', async () => {
    const trainerPromise = runGuard(developerGuard);
    flushRestore(makeProfile('TRAINER'));
    const trainerResult = await trainerPromise;
    expect(trainerResult instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(trainerResult as UrlTree)).toBe('/trainer/dashboard');
  });

  it('redirects authenticated TRAINER away from /login to /trainer/dashboard', async () => {
    const promise = runGuard(loginRedirectGuard);
    flushRestore(makeProfile('TRAINER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/trainer/dashboard');
  });

  it('redirects authenticated DEVELOPER away from /login to /developer/dashboard', async () => {
    const promise = runGuard(loginRedirectGuard);
    flushRestore(makeProfile('DEVELOPER'));
    const result = await promise;
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/developer/dashboard');
  });

  it('redirects users with mustChangePassword=true to /change-password and allows change-password route', async () => {
    const guardPromise = runGuard(trainerGuard);
    flushRestore(makeProfile('TRAINER', true));
    const guardResult = await guardPromise;
    expect(guardResult instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(guardResult as UrlTree)).toBe('/change-password');

    const pwPromise = runGuard(mustChangePasswordGuard);
    expect(await pwPromise).toBe(true);
  });
});
