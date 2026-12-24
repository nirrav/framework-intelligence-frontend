import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DebugSimApiService } from './services/debugsim-api.service';
import { DebugSimStateService } from './services/debugsim-state.service';
import { DebugSimTrainerApiService } from './services/debugsim-trainer-api.service';
import {
  DASHBOARD_TOUR_STEPS,
  HELP_TOPICS,
  WORKSPACE_TOUR_STEPS,
} from './services/tour-definitions';
import { AiMentorDrawerComponent } from './components/workspace/ai-mentor-drawer.component';

describe('DebugSim feature core services and definitions', () => {
  let httpMock: HttpTestingController;
  let api: DebugSimApiService;
  let trainerApi: DebugSimTrainerApiService;
  let state: DebugSimStateService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AiMentorDrawerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(DebugSimApiService);
    trainerApi = TestBed.inject(DebugSimTrainerApiService);
    state = TestBed.inject(DebugSimStateService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('defines 6 dashboard steps, 8 workspace steps, and 6 help topics', () => {
    expect(DASHBOARD_TOUR_STEPS.length).toBe(6);
    expect(WORKSPACE_TOUR_STEPS.length).toBe(8);
    expect(Object.keys(HELP_TOPICS).sort()).toEqual([
      'evidence',
      'hypothesis',
      'logSeverity',
      'rootCause',
      'scoring',
      'stackTrace',
    ]);
  });

  it('passes filter query params and preview flag on learner API calls', () => {
    api
      .getScenarios({ technology: 'SPRING_BOOT', difficulty: 'INTERMEDIATE', search: 'timeout' })
      .subscribe();
    const listReq = httpMock.expectOne(
      '/api/v1/scenarios?technology=SPRING_BOOT&difficulty=INTERMEDIATE&search=timeout',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    api.getWorkspace('sb-001', true).subscribe();
    const wsReq = httpMock.expectOne('/api/v1/sessions/sb-001/workspace?preview=true');
    expect(wsReq.request.method).toBe('GET');
    wsReq.flush({});
  });

  it('calls trainer import validation and track creation endpoints', () => {
    trainerApi.validateImport({ jsonText: '{"schemaVersion":"1.0"}' }).subscribe();
    const valReq = httpMock.expectOne('/api/v1/trainer/import/validate');
    expect(valReq.request.method).toBe('POST');
    expect(valReq.request.body).toEqual({
      jsonText: '{"schemaVersion":"1.0"}',
      manualTechnology: null,
      publishImported: true,
    });
    valReq.flush({ valid: true, errors: [] });

    trainerApi.createTrack({ name: 'Python FastAPI' }).subscribe();
    const trackReq = httpMock.expectOne('/api/v1/trainer/tracks');
    expect(trackReq.request.method).toBe('POST');
    trackReq.flush({ track: { id: 'PYTHON_FASTAPI', name: 'PYTHON FASTAPI' } });
  });

  it('manages font scaling and complete tour navigation', () => {
    expect(state.fontSize()).toBe('default');
    state.stepFontSize(1);
    httpMock.expectOne('/api/v1/preferences').flush({
      ...state.preferences(),
      fontSize: 'large',
    });
    expect(state.fontSize()).toBe('large');

    state.startTour('COMPLETE');
    expect(state.tourActive()).toBe(true);
    expect(state.tourSteps().length).toBe(14);
    state.nextTourStep();
    expect(state.tourStepIndex()).toBe(1);
    state.prevTourStep();
    expect(state.tourStepIndex()).toBe(0);
    state.closeTour();
    expect(state.tourActive()).toBe(false);
  });

  it('renders inline bold markers safely in AI mentor drawer', () => {
    const fixture = TestBed.createComponent(AiMentorDrawerComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('messages', [
      {
        id: 'm1',
        role: 'MENTOR',
        content: 'Check **OrderService.java** line 42.\n<script>alert(1)</script>',
        timestamp: '2026-12-24T00:00:00Z',
        followUpSuggestions: ['Tell me more'],
        pipelineMeta: { usedFollowUpResolution: true },
      },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('strong')?.textContent).toContain('Investigation Mentor');
    const boldMatches = Array.from(el.querySelectorAll('.ds-msg-body strong')).map(
      (n) => n.textContent,
    );
    expect(boldMatches).toContain('OrderService.java');
    expect(el.querySelector('.ds-msg-body script')).toBeNull();
    expect(el.textContent).toContain('Follow-up resolved');
    expect(el.textContent).toContain('Tell me more');
  });
});
