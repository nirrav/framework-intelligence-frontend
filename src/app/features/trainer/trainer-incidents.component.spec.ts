import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import { TrainerIncidentsComponent } from './trainer-incidents.component';

describe('TrainerIncidentsComponent unified DebugSim-backed management', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainerIncidentsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('does not render any of the four obsolete action buttons and explains DebugSim origin', () => {
    const fixture = TestBed.createComponent(TrainerIncidentsComponent);
    fixture.detectChanges();

    const initReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`,
    );
    expect(initReq.request.method).toBe('GET');
    initReq.flush({
      query: '',
      searchEngine: 'SQLITE_FTS5_HYBRID',
      page: 0,
      size: 20,
      totalHits: 0,
      expandedConcepts: [],
      results: [],
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Sync DebugSim');
    expect(text).not.toContain('Rebuild Index');
    expect(text).not.toContain('Import from Configuration');
    expect(text).not.toContain('Upload Incident JSON');
    expect(text).toContain('automatically from trainer-created DebugSim scenarios');
    expect(text).toContain('Manage DebugSim Scenarios');
    expect(text).toContain('No incidents found');
  });

  it('lists incidents, filters, publishes, and refreshes from backend', () => {
    const fixture = TestBed.createComponent(TrainerIncidentsComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({
        query: '',
        searchEngine: 'SQLITE_FTS5_HYBRID',
        page: 0,
        size: 20,
        totalHits: 1,
        expandedConcepts: [],
        results: [
          {
            incidentId: 'ds-java-001',
            title: 'Batch NPE Scenario',
            technology: 'CORE_JAVA',
            category: 'Batch',
            difficulty: 'INTERMEDIATE',
            status: 'DRAFT',
            tags: [],
            matchedFields: [],
            relevanceScore: 1,
            matchExplanation: '',
            snippet: '',
          },
        ],
      });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Batch NPE Scenario');
    expect(el.textContent).toContain('DRAFT');

    // Publish incident -> refreshes list showing PUBLISHED
    const comp = fixture.componentInstance as unknown as {
      publish: (id: string) => void;
    };
    comp.publish('ds-java-001');
    const pubReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.trainerIncidents.base}/ds-java-001/publish`,
    );
    expect(pubReq.request.method).toBe('POST');
    pubReq.flush({ id: 'ds-java-001', status: 'PUBLISHED' });

    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({
        query: '',
        searchEngine: 'SQLITE_FTS5_HYBRID',
        page: 0,
        size: 20,
        totalHits: 1,
        expandedConcepts: [],
        results: [
          {
            incidentId: 'ds-java-001',
            title: 'Batch NPE Scenario',
            technology: 'CORE_JAVA',
            category: 'Batch',
            difficulty: 'INTERMEDIATE',
            status: 'PUBLISHED',
            tags: [],
            matchedFields: [],
            relevanceScore: 1,
            matchExplanation: '',
            snippet: '',
          },
        ],
      });
    fixture.detectChanges();
    expect(el.textContent).toContain('PUBLISHED');
  });

  it('displays error banner when loading incidents fails', () => {
    const fixture = TestBed.createComponent(TrainerIncidentsComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush(
        { code: 'INTERNAL_ERROR', message: 'Database unavailable.' },
        { status: 500, statusText: 'Internal Server Error' },
      );
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Database unavailable');
  });
});
