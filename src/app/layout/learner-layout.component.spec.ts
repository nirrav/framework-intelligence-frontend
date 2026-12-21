import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../core/config/api.config';
import { AuthService } from '../core/services/auth.service';
import { LearnerLayoutComponent } from './learner-layout.component';

describe('LearnerLayoutComponent RBAC UI boundaries', () => {
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LearnerLayoutComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('does not render trainer-only XML upload or batch controls for LEARNER or DEVELOPER', () => {
    auth.login('dev', 'secret').subscribe();
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.login).flush({
      id: 'usr-dev',
      username: 'dev',
      email: 'dev@local.fie',
      role: 'DEVELOPER',
      permissions: ['INVESTIGATION_ACCESS', 'KB_READ', 'LEARNER_WORKSPACE'],
      enabled: true,
      authenticated: true,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'dev',
      role: 'DEVELOPER',
      permissions: ['INVESTIGATION_ACCESS', 'KB_READ', 'LEARNER_WORKSPACE'],
      maxInactiveIntervalSeconds: 1800,
    });

    const fixture = TestBed.createComponent(LearnerLayoutComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Learner Workspace');
    expect(text).not.toContain('XML Batch Imports');
    expect(text).not.toContain('Upload XML');
    expect(text).not.toContain('Run Batch');
    expect(text).not.toContain('Validate XML');
    expect(text).not.toContain('Knowledge Bases');
  });
});
