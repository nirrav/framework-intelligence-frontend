import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import { TrainerIncidentsComponent } from './trainer-incidents.component';

describe('TrainerIncidentsComponent persistence & lifecycle UX', () => {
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

  it('loads incidents sorted by updated and handles empty/error states', () => {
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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No incidents found');
  });

  it('validates, uploads JSON, clears stale file on edit, refreshes list, and publishes', () => {
    const fixture = TestBed.createComponent(TrainerIncidentsComponent);
    fixture.detectChanges();
    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({
        query: '',
        searchEngine: 'SQLITE_FTS5_HYBRID',
        page: 0,
        size: 20,
        totalHits: 0,
        expandedConcepts: [],
        results: [],
      });

    const comp = fixture.componentInstance as unknown as {
      uploadOpen: { set: (v: boolean) => void };
      selectedFile: File | null;
      uploadFilename: string;
      uploadJsonText: string;
      onJsonTextChanged: () => void;
      validateNow: () => void;
      triggerUpload: () => void;
      publish: (id: string) => void;
      syncFromDebugSim: () => void;
      rebuildSearchIndex: () => void;
    };

    comp.uploadOpen.set(true);
    comp.selectedFile = new File(['{}'], 'old.json', { type: 'application/json' });
    comp.uploadFilename = 'kafka.json';
    comp.uploadJsonText = '{"id":"inc-kafka","title":"Kafka Lag","technology":"SPRING_BOOT"}';
    // Editing textarea must discard stale File reference
    comp.onJsonTextChanged();
    expect(comp.selectedFile).toBeNull();

    comp.validateNow();
    const valReq = httpMock.expectOne(API_CONFIG.endpoints.trainerIncidents.validate);
    expect(valReq.request.method).toBe('POST');
    expect(valReq.request.body).toEqual({
      filename: 'kafka.json',
      jsonContent: comp.uploadJsonText,
    });
    valReq.flush({
      valid: true,
      detectedFormat: 'GENERIC_INCIDENT',
      incidentId: 'inc-kafka',
      title: 'Kafka Lag',
      technology: 'SPRING_BOOT',
      duplicateId: false,
      duplicateContent: false,
      errors: [],
      warnings: [],
    });

    comp.triggerUpload();
    const upReq = httpMock.expectOne(API_CONFIG.endpoints.trainerIncidents.upload);
    expect(upReq.request.method).toBe('POST');
    upReq.flush({
      uploadId: 1,
      outcome: 'IMPORTED',
      message: "Uploaded incident 'inc-kafka' with status DRAFT.",
      incident: {
        id: 'inc-kafka',
        title: 'Kafka Lag',
        technology: 'SPRING_BOOT',
        status: 'DRAFT',
        currentVersion: 1,
        tags: [],
        updatedAt: '2026-12-25T00:00:00Z',
      },
      warnings: [],
    });

    // Must refresh from backend with sortBy=updated
    const refreshReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`,
    );
    refreshReq.flush({
      query: '',
      searchEngine: 'SQLITE_FTS5_HYBRID',
      page: 0,
      size: 20,
      totalHits: 1,
      expandedConcepts: [],
      results: [
        {
          incidentId: 'inc-kafka',
          title: 'Kafka Lag',
          technology: 'SPRING_BOOT',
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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Kafka Lag');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('DRAFT');

    // Publish incident -> refreshes list showing PUBLISHED
    comp.publish('inc-kafka');
    const pubReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.trainerIncidents.base}/inc-kafka/publish`,
    );
    expect(pubReq.request.method).toBe('POST');
    pubReq.flush({ id: 'inc-kafka', status: 'PUBLISHED' });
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
            incidentId: 'inc-kafka',
            title: 'Kafka Lag',
            technology: 'SPRING_BOOT',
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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('PUBLISHED');

    // Sync DebugSim & Rebuild Index endpoints
    comp.syncFromDebugSim();
    const syncReq = httpMock.expectOne(
      `${API_CONFIG.endpoints.trainerIncidents.base}/sync-debugsim`,
    );
    expect(syncReq.request.method).toBe('POST');
    syncReq.flush({
      scenariosScanned: 21,
      imported: 1,
      updated: 0,
      alreadyInSync: 20,
      failed: 0,
      details: [],
    });
    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({ query: '', searchEngine: 'SQLITE_FTS5_HYBRID', page: 0, size: 20, totalHits: 1, expandedConcepts: [], results: [] });

    comp.rebuildSearchIndex();
    const idxReq = httpMock.expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}/reindex`);
    expect(idxReq.request.method).toBe('POST');
    idxReq.flush({
      totalIncidents: 21,
      reindexed: 21,
      fts5Enabled: true,
      searchEngine: 'SQLITE_FTS5_HYBRID',
      databasePath: 'C:/data/fie.db',
    });
    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({ query: '', searchEngine: 'SQLITE_FTS5_HYBRID', page: 0, size: 20, totalHits: 1, expandedConcepts: [], results: [] });
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('DebugSim sync complete');
    expect(text).toContain('Search index rebuilt');
  });

  it('displays error banner when upload fails', () => {
    const fixture = TestBed.createComponent(TrainerIncidentsComponent);
    fixture.detectChanges();
    httpMock
      .expectOne(`${API_CONFIG.endpoints.trainerIncidents.base}?sortBy=updated&page=0&size=20`)
      .flush({ query: '', searchEngine: 'SQLITE_FTS5_HYBRID', page: 0, size: 20, totalHits: 0, expandedConcepts: [], results: [] });

    const comp = fixture.componentInstance as unknown as {
      uploadOpen: { set: (v: boolean) => void };
      uploadJsonText: string;
      validationReport: { set: (v: unknown) => void };
      triggerUpload: () => void;
    };
    comp.uploadOpen.set(true);
    comp.uploadJsonText = '{"id":"dup-id","title":"Dup"}';
    comp.validationReport.set({
      valid: true,
      duplicateId: false,
      duplicateContent: false,
      errors: [],
      warnings: [],
    });
    comp.triggerUpload();
    httpMock.expectOne(API_CONFIG.endpoints.trainerIncidents.upload).flush(
      { code: 'DUPLICATE_INCIDENT_ID', message: 'Incident already exists.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Incident already exists');
  });
});
