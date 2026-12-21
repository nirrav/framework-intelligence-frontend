import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import {
  ImportBatch,
  ImportBatchDiagnostic,
  OneClickImportResponse,
} from '../../core/models/xml-knowledge.models';
import { TrainerBatchHistoryComponent } from './trainer-batch-history.component';

describe('TrainerBatchHistoryComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainerBatchHistoryComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('supports one-click import right from XML Batch Imports and refreshes batch history', () => {
    const batch: ImportBatch = {
      id: 'batch-hist-1',
      knowledgeBaseId: 'kb-demo',
      sourceFilename: 'demo.xml',
      xmlSha256: 'deadbeef',
      schemaVersion: '1.0',
      status: 'COMPLETED',
      uploadedAt: '2026-12-22T00:10:00Z',
      startedAt: '2026-12-22T00:10:05Z',
      completedAt: '2026-12-22T00:10:08Z',
      recordsDiscovered: 10,
      recordsImported: 10,
      recordsSkipped: 0,
      errorCount: 0,
      warningCount: 1,
      resultingVersion: 2,
      uploadedBy: 'trainer',
      summaryMessage: 'Imported 10 record(s).',
    };

    const diag: ImportBatchDiagnostic = {
      id: 42,
      batchId: 'batch-hist-1',
      severity: 'WARNING',
      category: 'SCHEMA_VALIDATION',
      section: 'labels',
      recordId: 'lbl-1',
      field: 'tooltip',
      message: 'Tooltip is blank.',
      createdAt: '2026-12-22T00:10:06Z',
    };

    const fixture = TestBed.createComponent(TrainerBatchHistoryComponent);
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatches).flush([batch]);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('XML Knowledge Base Import');
    expect(text).toContain('batch-hist-1');
    expect(text).toContain('demo.xml');
    expect(text).toContain('COMPLETED');

    // View details modal
    const detailsBtn = (
      Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    ).find((b) => b.textContent?.includes('View Details'));
    detailsBtn?.click();
    fixture.detectChanges();

    httpMock.expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-hist-1`).flush(batch);
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-hist-1/diagnostics`)
      .flush([diag]);
    fixture.detectChanges();

    const modalText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(modalText).toContain('Tooltip is blank.');
    expect(modalText).toContain('SCHEMA_VALIDATION');
    expect(modalText).toContain('v2');

    // Close modal and trigger one-click import
    (
      Array.from(fixture.nativeElement.querySelectorAll('.modal-footer button')) as HTMLButtonElement[]
    )
      .find((b) => b.textContent?.includes('Close'))
      ?.click();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#xmlFileInput') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [new File(['<knowledgeBase/>'], 'new.xml', { type: 'application/xml' })],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    (
      Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    )
      .find((b) => b.textContent?.includes('UPLOAD & IMPORT'))
      ?.click();
    fixture.detectChanges();

    const oneClickRes: OneClickImportResponse = {
      batchId: 'batch-hist-2',
      knowledgeBaseId: 'kb-demo',
      sourceFilename: 'new.xml',
      status: 'COMPLETED',
      validationSummary: 'Imported 5 record(s).',
      recordsDiscovered: 5,
      recordsImported: 5,
      recordsSkipped: 0,
      errorCount: 0,
      warningCount: 0,
      resultingVersion: 3,
      duplicate: false,
      diagnostics: [],
    };
    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBatchesImport).flush(oneClickRes);

    // Expect completion details + refreshed batch history list
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBatches}/batch-hist-2`)
      .flush({ ...batch, id: 'batch-hist-2', sourceFilename: 'new.xml', resultingVersion: 3 });
    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBases).flush([]);
    httpMock
      .expectOne(API_CONFIG.endpoints.knowledgeBatches)
      .flush([{ ...batch, id: 'batch-hist-2', sourceFilename: 'new.xml' }, batch]);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('new.xml');
  });
});
