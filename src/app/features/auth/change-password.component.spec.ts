import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/config/api.config';
import { apiErrorInterceptor } from '../../core/interceptors/api-error.interceptor';
import { AuthService } from '../../core/services/auth.service';
import { ChangePasswordComponent } from './change-password.component';

describe('ChangePasswordComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangePasswordComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    auth = TestBed.inject(AuthService);

    // Seed an authenticated user requiring password change
    auth.login('nirrav.sawla', 'superuser').subscribe();
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.login).flush({
      id: 'u-1',
      username: 'nirrav.sawla',
      email: 'nirrav.sawla@example.com',
      role: 'LEARNER',
      permissions: ['LEARNER_WORKSPACE'],
      enabled: true,
      mustChangePassword: true,
      authenticated: true,
      createdAt: '2026-12-25T00:00:00Z',
      updatedAt: '2026-12-25T00:00:00Z',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'nirrav.sawla',
      role: 'LEARNER',
      permissions: ['LEARNER_WORKSPACE'],
      mustChangePassword: true,
      maxInactiveIntervalSeconds: 1800,
    });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('rejects reusing the default password and submits valid password change', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ChangePasswordComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const currentInput = el.querySelector('#currentPassword') as HTMLInputElement;
    const newInput = el.querySelector('#newPassword') as HTMLInputElement;
    const confirmInput = el.querySelector('#confirmPassword') as HTMLInputElement;
    const form = el.querySelector('form') as HTMLFormElement;

    // Attempt default password reuse
    currentInput.value = 'superuser';
    currentInput.dispatchEvent(new Event('input'));
    newInput.value = 'superuser';
    newInput.dispatchEvent(new Event('input'));
    confirmInput.value = 'superuser';
    confirmInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(el.textContent).toContain('cannot be the default password');
    expect(navigateSpy).not.toHaveBeenCalled();

    // Submit valid strong password
    newInput.value = 'NewStrongPass99!';
    newInput.dispatchEvent(new Event('input'));
    confirmInput.value = 'NewStrongPass99!';
    confirmInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    const req = httpMock.expectOne(API_CONFIG.endpoints.auth.changePassword);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      currentPassword: 'superuser',
      newPassword: 'NewStrongPass99!',
      confirmPassword: 'NewStrongPass99!',
    });
    req.flush({
      id: 'u-1',
      username: 'nirrav.sawla',
      email: 'nirrav.sawla@example.com',
      role: 'LEARNER',
      permissions: ['LEARNER_WORKSPACE'],
      enabled: true,
      mustChangePassword: false,
      authenticated: true,
      createdAt: '2026-12-25T00:00:00Z',
      updatedAt: '2026-12-25T00:01:00Z',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'nirrav.sawla',
      role: 'LEARNER',
      permissions: ['LEARNER_WORKSPACE'],
      mustChangePassword: false,
      maxInactiveIntervalSeconds: 1800,
    });

    expect(auth.mustChangePassword()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith('/learner/dashboard');
  });
});
