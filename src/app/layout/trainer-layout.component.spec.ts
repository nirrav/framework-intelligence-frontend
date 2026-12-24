import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../core/config/api.config';
import { AuthService } from '../core/services/auth.service';
import { TrainerLayoutComponent } from './trainer-layout.component';

describe('TrainerLayoutComponent navigation and retired feature removal', () => {
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainerLayoutComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders Trainer navigation without retired Knowledge Bases, XML Batch Imports, or Knowledge Explorer entries', () => {
    auth.login('trainer', 'secret').subscribe();
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.login).flush({
      id: 'usr-trainer',
      username: 'trainer',
      email: 'trainer@local.fie',
      role: 'TRAINER',
      permissions: ['TRAINER_WORKSPACE', 'INCIDENT_MANAGE'],
      enabled: true,
      authenticated: true,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'trainer',
      role: 'TRAINER',
      permissions: ['TRAINER_WORKSPACE', 'INCIDENT_MANAGE'],
      maxInactiveIntervalSeconds: 1800,
    });

    const fixture = TestBed.createComponent(TrainerLayoutComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Trainer Workspace');
    expect(text).toContain('Dashboard');
    expect(text).toContain('Incidents');
    expect(text).toContain('DebugSim Manager');
    expect(text).toContain('User Management');
    expect(text).toContain('Account');

    expect(text).not.toContain('Knowledge Bases');
    expect(text).not.toContain('XML Batch Imports');
    expect(text).not.toContain('Knowledge Explorer');
  });
});
