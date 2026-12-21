import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_CONFIG } from '../../core/config/api.config';
import { apiErrorInterceptor } from '../../core/interceptors/api-error.interceptor';
import {
  ImportBatch,
  ImportBatchDiagnostic,
  OneClickImportResponse,
} from '../../core/models/xml-knowledge.models';
import { TrainerKnowledgeBasesComponent } from './trainer-knowledge-bases.component';

function makeResponse(
  overrides: Partial<OneClickImportResponse> = {},
): OneClickImportResponse {
  return {
    batchId: 'batch-oneclick-1',
    knowledgeBaseId: 'kb-sample',
    sourceFilename: 'framework-config.xml',
    status: 'COMPLETED',
    validationSummary: 'Imported 12 record(s) and activated knowledge-base version 3.',
    recordsDiscovered: 12,
    recordsImported: 12,
    recordsSkipped: 0,
    errorCount: 0,
    warningCount: 1,
    resultingVersion: 3,
    duplicate: false,
    diagnostics: [],
    ...overrides,
  };
}

function makeBatch(overrides: Partial<ImportBatch> = {}): ImportBatch {
  return {
    id: 'batch-oneclick-1',
    knowledgeBaseId: 'kb-sample',
    sourceFilename: 'framework-config.xml',
    xmlSha256: 'abc123',
    schemaVersion: '1.0',
    status: 'COMPLETED',
    uploadedAt: '2026-12-22T02:00:00Z',
    startedAt: '2026-12-22T02:00:01Z',
    completedAt: '2026-12-22T02:00:03Z',
    recordsDiscovered: 12,
    recordsImported: 12,
    recordsSkipped: 0,
    errorCount: 0,
    warningCount: 1,
    resultingVersion: 3,
    uploadedBy: 'trainer',
    summaryMessage: 'Imported 12 record(s) and activated knowledge-base version 3.',
    ...overrides,
  };
}

function makeDiag(overrides: Partial<ImportBatchDiagnostic> = {}): ImportBatchDiagnostic {
  return {
    id: 1,
    batchId: 'batch-oneclick-1',
    severity: 'ERROR',
    category: 'MISSING_REFERENCE',
    section: 'relationships',
    recordId: 'rel-1',
    field: 'targetRef',
    message: 'Target record does not exist.',
    createdAt: '2026-12-22T02:00:02Z',
    ...overrides,
  };
}

describe('TrainerKnowledgeBasesComponent (One-Click XML Import)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=test-csrf-token; path=/';
    await TestBed.configureTestingModule({
      imports: [TrainerKnowledgeBasesComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  function createComponent() {
    const fixture = TestBed.createComponent(TrainerKnowledgeBasesComponent);
    fixture.detectChanges();
    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBases).flush([]);
    fixture.detectChanges();
    return fixture;
  }

  function selectFile(fixture: ReturnType<typeof createComponent>, file: File): void {
    const input = fixture.nativeElement.querySelector('#xmlFileInput') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function findButton(
    fixture: ReturnType<typeof createComponent>,
    text: string,
  ): HTMLButtonElement | undefined {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    return buttons.find((btn) => btn.textContent?.includes(text));
  }

  it('rejects non-XML files and does not render manual 4-step buttons', () => {
    const fixture = createComponent();
    selectFile(fixture, new File(['hello'], 'notes.txt', { type: 'text/plain' }));

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Unsupported file "notes.txt"');
    expect(findButton(fixture, 'UPLOAD & IMPORT')).toBeUndefined();
    expect(findButton(fixture, 'Validate XML')).toBeUndefined();
    expect(findButton(fixture, 'Run Batch')).toBeUndefined();
  });

  it('performs one-click import with CSRF header, prevents duplicate clicks, refreshes KB overview, and shows success summary', () => {
    const fixture = createComponent();
    const xmlFile = new File(['<knowledgeBase/>'], 'framework-config.xml', {
      type: 'application/xml',
    });

    selectFile(fixture, xmlFile);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('framework-config.xml');
    expect(findButton(fixture, 'Validate XML')).toBeUndefined();
    expect(findButton(fixture, 'Run Batch')).toBeUndefined();

    const importBtn = findButton(fixture, 'UPLOAD & IMPORT');
    expect(importBtn).toBeTruthy();
    importBtn?.click();
    // Duplicate click while in flight should not send a second request
    importBtn?.click();
    fixture.detectChanges();

    const progressText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(progressText).toContain('Uploading XML');
    expect(progressText).toContain('Validating XML');
    expect(progressText).toContain('Activating knowledge-base version');

    const req = httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatchesImport);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('X-XSRF-TOKEN')).toBe('test-csrf-token');
    expect(req.request.headers.has('Content-Type')).toBe(false);
    expect(req.request.body instanceof FormData).toBe(true);
    expect((req.request.body as FormData).has('file')).toBe(true);

    req.flush(
      makeResponse({
        diagnostics: [
          makeDiag({
            severity: 'WARNING',
            category: 'SCHEMA_VALIDATION',
            message: 'Optional description missing.',
          }),
        ],
      }),
    );

    // Completion loads batch metadata (for completedAt) + KB list (for KB name) + parent KB overview refresh
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-oneclick-1`)
      .flush(makeBatch());

    const kbReqs = httpMock.match(API_CONFIG.endpoints.knowledgeBases);
    expect(kbReqs.length).toBe(2);
    const kbSummary = [
      {
        id: 'kb-sample',
        name: 'Framework Config KB',
        domain: 'framework',
        currentVersion: 3,
        verified: true,
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-22T02:00:03Z',
      },
    ];
    kbReqs.forEach((r) => r.flush(kbSummary));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Import Completed');
    expect(text).toContain('Framework Config KB');
    expect(text).toContain('kb-sample');
    expect(text).toContain('v3');
    expect(text).toContain('Optional description missing.');
    expect(text).toContain('Explore Imported Knowledge');
    expect(text).toContain('View Knowledge Base');
    expect(text).toContain('Upload Another XML');
  });

  it('polls batch detail endpoint when backend returns non-terminal PROCESSING status', () => {
    vi.useFakeTimers();
    const fixture = createComponent();
    selectFile(
      fixture,
      new File(['<knowledgeBase/>'], 'async.xml', { type: 'application/xml' }),
    );
    findButton(fixture, 'UPLOAD & IMPORT')?.click();
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatchesImport).flush(
      makeResponse({
        sourceFilename: 'async.xml',
        status: 'PROCESSING',
        recordsImported: 0,
        resultingVersion: null,
      }),
    );
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('PROCESSING');

    vi.advanceTimersByTime(3000);
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-oneclick-1`)
      .flush(makeBatch({ sourceFilename: 'async.xml', status: 'COMPLETED' }));
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-oneclick-1/diagnostics`)
      .flush([]);

    // Completion details + overview refresh
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-oneclick-1`)
      .flush(makeBatch({ sourceFilename: 'async.xml', status: 'COMPLETED' }));
    httpMock.match(API_CONFIG.endpoints.knowledgeBases).forEach((r) =>
      r.flush([
        {
          id: 'kb-sample',
          name: 'Async KB',
          domain: 'framework',
          currentVersion: 3,
          verified: true,
          createdAt: '2026-12-20T00:00:00Z',
          updatedAt: '2026-12-22T02:00:03Z',
        },
      ]),
    );
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Import Completed');
  });

  it('renders validation failure diagnostics and states no records were imported', () => {
    const fixture = createComponent();
    selectFile(
      fixture,
      new File(['<knowledgeBase/>'], 'invalid.xml', { type: 'application/xml' }),
    );
    findButton(fixture, 'UPLOAD & IMPORT')?.click();
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatchesImport).flush(
      makeResponse({
        sourceFilename: 'invalid.xml',
        status: 'VALIDATION_FAILED',
        recordsDiscovered: 5,
        recordsImported: 0,
        errorCount: 1,
        warningCount: 0,
        resultingVersion: null,
        validationSummary: 'Validation failed with 1 error(s) and 0 warning(s).',
        diagnostics: [makeDiag()],
      }),
    );
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Validation Failed');
    expect(text).toContain('No records were imported into the database.');
    expect(text).toContain('MISSING_REFERENCE');
    expect(text).toContain('Target record does not exist.');
    expect(findButton(fixture, 'Upload Corrected XML')).toBeTruthy();
  });

  it('renders processing failure screen with batch ID and diagnostics without retry for backend FAILED status', () => {
    const fixture = createComponent();
    selectFile(
      fixture,
      new File(['<knowledgeBase/>'], 'broken.xml', { type: 'application/xml' }),
    );
    findButton(fixture, 'UPLOAD & IMPORT')?.click();
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatchesImport).flush(
      makeResponse({
        batchId: 'batch-fail-99',
        sourceFilename: 'broken.xml',
        status: 'FAILED',
        recordsDiscovered: 4,
        recordsImported: 0,
        errorCount: 1,
        warningCount: 0,
        resultingVersion: null,
        validationSummary: 'Import failed and rolled back cleanly; previous active version unchanged.',
        diagnostics: [
          makeDiag({
            batchId: 'batch-fail-99',
            category: 'PERSISTENCE_ERROR',
            message: 'Database import transaction rolled back.',
          }),
        ],
      }),
    );
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Import Did Not Complete');
    expect(text).toContain('batch-fail-99');
    expect(text).toContain('PERSISTENCE_ERROR');
    expect(findButton(fixture, 'Retry Import')).toBeUndefined();
    expect(findButton(fixture, 'Upload Another XML')).toBeTruthy();
  });

  it('offers safe Retry Import only on transient server/network failures', () => {
    const fixture = createComponent();
    selectFile(
      fixture,
      new File(['<knowledgeBase/>'], 'retry.xml', { type: 'application/xml' }),
    );
    findButton(fixture, 'UPLOAD & IMPORT')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne(API_CONFIG.endpoints.knowledgeBatchesImport)
      .flush(
        { status: 503, code: 'UNAVAILABLE', message: 'Temporary outage.', details: [] },
        { status: 503, statusText: 'Service Unavailable' },
      );
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Temporary outage.');
    expect(findButton(fixture, 'Retry Import')).toBeTruthy();
  });
});
