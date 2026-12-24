import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/config/api.config';
import { apiErrorInterceptor } from '../../core/interceptors/api-error.interceptor';
import { UserProfileResponse } from '../../core/models/auth.models';
import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

function makeProfile(role: string | null | undefined, username = 'alice'): UserProfileResponse {
  return {
    id: 'usr-1',
    username,
    email: `${username}@local.fie`,
    role: role as UserProfileResponse['role'],
    permissions: [],
    enabled: true,
    authenticated: true,
    sessionExpiresAt: '2026-12-21T02:00:00Z',
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
  };
}

describe('LoginComponent & AuthService', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function fillAndSubmit(
    fixture: ReturnType<typeof TestBed.createComponent<LoginComponent>>,
    identifier: string,
    password: string,
  ): void {
    const el = fixture.nativeElement as HTMLElement;
    const idInput = el.querySelector('#loginIdentifier') as HTMLInputElement;
    const pwInput = el.querySelector('#loginPassword') as HTMLInputElement;
    idInput.value = identifier;
    idInput.dispatchEvent(new Event('input'));
    pwInput.value = password;
    pwInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function flushLoginSequence(
    identifier: string,
    password: string,
    responseProfile: UserProfileResponse,
  ): void {
    const csrfReq = httpMock.expectOne(API_CONFIG.endpoints.auth.csrf);
    csrfReq.flush({ headerName: 'X-XSRF-TOKEN', parameterName: '_csrf' });

    const loginReq = httpMock.expectOne(API_CONFIG.endpoints.auth.login);
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.withCredentials).toBe(true);
    expect(loginReq.request.body).toEqual({ usernameOrEmail: identifier, password });
    expect(Object.keys(loginReq.request.body)).toEqual(['usernameOrEmail', 'password']);
    loginReq.flush(responseProfile);
  }

  it('navigates TRAINER to /trainer/dashboard and sends only credentials', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'trainer', 'secret');
    flushLoginSequence('trainer', 'secret', makeProfile('TRAINER', 'trainer'));

    const sessionReq = httpMock.expectOne(API_CONFIG.endpoints.auth.session);
    sessionReq.flush({
      valid: true,
      username: 'trainer',
      role: 'TRAINER',
      permissions: ['KB_READ', 'KB_WRITE', 'TRAINER_WORKSPACE'],
      expiresAt: '2026-12-21T02:00:00Z',
      maxInactiveIntervalSeconds: 1800,
    });

    expect(navigateSpy).toHaveBeenCalledWith('/trainer/dashboard');
    expect(auth.role()).toBe('TRAINER');
  });

  it('navigates LEARNER to /learner/dashboard', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'learner@local.fie', 'secret');
    flushLoginSequence('learner@local.fie', 'secret', makeProfile('LEARNER', 'learner'));

    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'learner',
      role: 'LEARNER',
      permissions: ['KB_READ', 'INVESTIGATION_ACCESS', 'LEARNER_WORKSPACE'],
      expiresAt: '2026-12-21T02:00:00Z',
      maxInactiveIntervalSeconds: 1800,
    });

    expect(navigateSpy).toHaveBeenCalledWith('/learner/dashboard');
  });

  it('navigates DEVELOPER to /developer/dashboard (never /learner/dashboard)', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'dev@local.fie', 'secret');
    flushLoginSequence('dev@local.fie', 'secret', makeProfile('DEVELOPER', 'dev'));

    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'dev',
      role: 'DEVELOPER',
      permissions: ['KB_READ', 'INVESTIGATION_ACCESS', 'DEVELOPER_WORKSPACE'],
      expiresAt: '2026-12-21T02:00:00Z',
      maxInactiveIntervalSeconds: 1800,
    });

    expect(navigateSpy).toHaveBeenCalledWith('/developer/dashboard');
    expect(auth.role()).toBe('DEVELOPER');
  });

  it('treats missing role as an error, logs out, and does not redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'mystery', 'secret');
    flushLoginSequence('mystery', 'secret', makeProfile(null, 'mystery'));

    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.logout).flush({ loggedOut: true });
    fixture.detectChanges();

    expect(navigateSpy).not.toHaveBeenCalled();
    expect(auth.isAuthenticated()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('role was missing');
  });

  it('treats unsupported role as an error, logs out, and does not redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'admin', 'secret');
    flushLoginSequence('admin', 'secret', makeProfile('SUPER_ADMIN', 'admin'));

    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.logout).flush({ loggedOut: true });
    fixture.detectChanges();

    expect(navigateSpy).not.toHaveBeenCalled();
    expect(auth.isAuthenticated()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('not supported');
  });

  it('clears authentication state on logout and handles expired session 401 redirect', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    // Simulate logout
    let logoutDone = false;
    auth.logout().subscribe(() => {
      logoutDone = true;
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.logout).flush({ loggedOut: true });
    expect(logoutDone).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);

    // Simulate 401 on protected endpoint via interceptor
    const http = TestBed.inject(HttpClient);
    let errored = false;
    http.get(API_CONFIG.endpoints.developer.dashboard).subscribe({
      error: () => {
        errored = true;
      },
    });
    httpMock
      .expectOne(API_CONFIG.endpoints.developer.dashboard)
      .flush(
        { status: 401, code: 'UNAUTHENTICATED', message: 'Expired', details: [] },
        { status: 401, statusText: 'Unauthorized' },
      );

    expect(errored).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
  });

  it('redirects newly seeded user with mustChangePassword=true to /change-password', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    fillAndSubmit(fixture, 'nirrav.sawla', 'superuser');
    flushLoginSequence('nirrav.sawla', 'superuser', {
      ...makeProfile('LEARNER', 'nirrav.sawla'),
      mustChangePassword: true,
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'nirrav.sawla',
      role: 'LEARNER',
      permissions: ['LEARNER_WORKSPACE'],
      mustChangePassword: true,
      maxInactiveIntervalSeconds: 1800,
    });

    expect(navigateSpy).toHaveBeenCalledWith('/change-password');
    expect(auth.mustChangePassword()).toBe(true);
  });
});
