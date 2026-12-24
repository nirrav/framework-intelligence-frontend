import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import { normalizeUserRole, resolveHomeRouteForRole } from '../../core/models/auth.models';
import { AuthService } from '../../core/services/auth.service';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { TrainerIncidentApiService } from '../../core/services/trainer-incident-api.service';
import { DeveloperLayoutComponent } from '../../layout/developer-layout.component';

describe('Role normalization, Developer Workspace & Trainer Incident APIs', () => {
  let httpMock: HttpTestingController;
  let developerApi: DeveloperApiService;
  let trainerIncidentApi: TrainerIncidentApiService;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeveloperLayoutComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    developerApi = TestBed.inject(DeveloperApiService);
    trainerIncidentApi = TestBed.inject(TrainerIncidentApiService);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('normalizes roles centrally and never defaults unknown roles to LEARNER', () => {
    expect(normalizeUserRole('DEVELOPER')).toBe('DEVELOPER');
    expect(normalizeUserRole('ROLE_DEVELOPER')).toBe('DEVELOPER');
    expect(normalizeUserRole('  developer  ')).toBe('DEVELOPER');
    expect(normalizeUserRole({ authority: 'ROLE_TRAINER' })).toBe('TRAINER');
    expect(normalizeUserRole('learner')).toBe('LEARNER');
    expect(normalizeUserRole('UNKNOWN')).toBeNull();
    expect(normalizeUserRole('')).toBeNull();
    expect(normalizeUserRole(null)).toBeNull();

    expect(resolveHomeRouteForRole('TRAINER')).toBe('/trainer/dashboard');
    expect(resolveHomeRouteForRole('LEARNER')).toBe('/learner/dashboard');
    expect(resolveHomeRouteForRole('DEVELOPER')).toBe('/developer/dashboard');
    expect(resolveHomeRouteForRole(null)).toBeNull();
  });

  it('calls real Developer API endpoints for dashboard, mentor, conversations, and incidents', () => {
    developerApi.getDashboard().subscribe();
    httpMock.expectOne(API_CONFIG.endpoints.developer.dashboard).flush({
      publishedIncidentCount: 4,
      incidentsByTechnology: { SPRING_BOOT: 2, JSP: 2 },
      conversationCount: 1,
      recentConversations: [],
      recentIncidents: [],
      searchEngine: 'SQLITE_FTS5',
    });

    developerApi
      .askMentor({ question: 'Why is my transaction rolling back?', conversationId: 'conv-1' })
      .subscribe();
    const askReq = httpMock.expectOne(API_CONFIG.endpoints.developer.mentorAsk);
    expect(askReq.request.method).toBe('POST');
    expect(askReq.request.body).toEqual({
      question: 'Why is my transaction rolling back?',
      conversationId: 'conv-1',
    });
    askReq.flush({});

    developerApi.renameConversation('conv-1', 'Rollback Debug').subscribe();
    const renameReq = httpMock.expectOne(`${API_CONFIG.endpoints.developer.conversations}/conv-1`);
    expect(renameReq.request.method).toBe('PATCH');
    renameReq.flush({});

    developerApi.deleteConversation('conv-1').subscribe();
    const delReq = httpMock.expectOne(`${API_CONFIG.endpoints.developer.conversations}/conv-1`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);

    developerApi
      .searchIncidents({ q: 'NullPointerException', technology: 'SPRING_BOOT', page: 0, size: 10 })
      .subscribe();
    const searchReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.developer.incidentsSearch}?q=NullPointerException&technology=SPRING_BOOT&page=0&size=10`,
    );
    expect(searchReq.request.method).toBe('GET');
    searchReq.flush({ query: 'NullPointerException', results: [], totalHits: 0, page: 0, size: 10 });

    developerApi.getRelatedIncidents('inc-1', 5).subscribe();
    httpMock
      .expectOne(`${API_CONFIG.endpoints.developer.incidents}/inc-1/related?limit=5`)
      .flush([]);
  });

  it('calls real Trainer Incident Management endpoints', () => {
    trainerIncidentApi.listIncidents({ page: 0, size: 20 }).subscribe();
    const listReq = httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?page=0&size=20`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ query: '', searchEngine: 'SQLITE_FTS5_HYBRID', page: 0, size: 20, totalHits: 0, expandedConcepts: [], results: [] });

    trainerIncidentApi.publish('inc-1').subscribe();
    const pubReq = httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/inc-1/publish`);
    expect(pubReq.request.method).toBe('POST');
    pubReq.flush({});

    trainerIncidentApi.unpublish('inc-1').subscribe();
    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/inc-1/unpublish`)
      .flush({});

    trainerIncidentApi.archive('inc-1').subscribe();
    httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/inc-1/archive`).flush({});

    trainerIncidentApi.getVersions('inc-1').subscribe();
    httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/inc-1/versions`).flush([]);

    trainerIncidentApi.exportOriginal('inc-1').subscribe();
    httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/inc-1/export`).flush('{}');
  });

  it('renders dedicated Developer navigation without Learner or Trainer controls', () => {
    auth.login('dev', 'secret').subscribe();
    httpMock.expectOne(API_CONFIG.endpoints.auth.csrf).flush({
      headerName: 'X-XSRF-TOKEN',
      parameterName: '_csrf',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.login).flush({
      id: 'usr-dev',
      username: 'dev',
      email: 'dev@local.fie',
      role: 'ROLE_DEVELOPER',
      permissions: ['DEVELOPER_WORKSPACE'],
      enabled: true,
      authenticated: true,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    });
    httpMock.expectOne(API_CONFIG.endpoints.auth.session).flush({
      valid: true,
      username: 'dev',
      role: 'DEVELOPER',
      permissions: ['DEVELOPER_WORKSPACE'],
      maxInactiveIntervalSeconds: 1800,
    });

    const fixture = TestBed.createComponent(DeveloperLayoutComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Developer Workspace');
    expect(text).toContain('Developer Mentor');
    expect(text).toContain('Incident Explorer');
    expect(text).toContain('Conversation History');
    expect(text).not.toContain('DebugSim Lab');
    expect(text).not.toContain('XML Batch Imports');
    expect(text).not.toContain('Knowledge Bases');
  });
});
