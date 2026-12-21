import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import { KnowledgeExplorerComponent } from './knowledge-explorer.component';

describe('KnowledgeExplorerComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KnowledgeExplorerComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads KB active version, queries sections, relationships, rules, and applies scope filters', async () => {
    const fixture = TestBed.createComponent(KnowledgeExplorerComponent);
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.knowledgeBases).flush([
      {
        id: 'kb-1',
        name: 'Framework KB',
        domain: 'framework',
        currentVersion: 2,
        verified: true,
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-22T00:00:00Z',
      },
    ]);

    httpMock.expectOne(`${API_CONFIG.endpoints.knowledgeBases}/kb-1/active-version`).flush({
      knowledgeBaseId: 'kb-1',
      versionNumber: 2,
      knowledgeVersion: '2.0',
      verified: true,
      current: true,
      createdAt: '2026-12-22T00:00:00Z',
    });

    httpMock.expectOne(`${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions`).flush([
      {
        knowledgeBaseId: 'kb-1',
        versionNumber: 2,
        knowledgeVersion: '2.0',
        verified: true,
        current: true,
        createdAt: '2026-12-22T00:00:00Z',
      },
      {
        knowledgeBaseId: 'kb-1',
        versionNumber: 1,
        knowledgeVersion: '1.0',
        verified: true,
        current: false,
        createdAt: '2026-12-20T00:00:00Z',
      },
    ]);

    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions/2/sections/metadataRecords`)
      .flush([
        {
          id: 'm1',
          metadataCode: 'CUST_NAME',
          objectName: 'Customer',
          attributeCode: 'name',
          fieldType: 'TEXT',
          metadataType: 'FIELD',
          company: 'ACME',
          configVersion: '1.0',
          context: 'CREATE',
          attributes: {},
          verified: true,
        },
      ]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('CUST_NAME');

    // Switch to Relationships tab
    const tabButtons = Array.from(
      fixture.nativeElement.querySelectorAll('.tab-btn'),
    ) as HTMLButtonElement[];
    tabButtons.find((b) => b.textContent?.includes('Relationships'))?.click();
    fixture.detectChanges();

    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions/2/relationships`)
      .flush([
        {
          id: 'rel-1',
          sourceSection: 'metadataRecords',
          sourceRef: 'CUST_NAME',
          targetSection: 'labels',
          targetRef: 'LBL_CUST_NAME',
          relationshipType: 'REFERENCES',
          company: 'ACME',
          configVersion: '1.0',
          context: 'CREATE',
          conditions: [],
          metadata: {},
          verified: true,
        },
      ]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('LBL_CUST_NAME');

    // Switch to Rules tab and apply scope filter
    tabButtons.find((b) => b.textContent?.includes('Rules'))?.click();
    fixture.detectChanges();
    httpMock
      .expectOne(`${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions/2/rules`)
      .flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const companyInput = fixture.nativeElement.querySelector('#expCompany') as HTMLInputElement;
    companyInput.value = 'ACME';
    companyInput.dispatchEvent(new Event('input'));
    const contextInput = fixture.nativeElement.querySelector('#expContext') as HTMLInputElement;
    contextInput.value = 'CREATE';
    contextInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();

    const applyBtn = (
      Array.from(fixture.nativeElement.querySelectorAll('.filter-actions button')) as HTMLButtonElement[]
    ).find((b) => b.textContent?.includes('Apply Filters'));
    applyBtn?.click();
    fixture.detectChanges();

    const filteredReq = httpMock.expectOne(
      (req) =>
        req.url === `${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions/2/rules` &&
        req.params.get('company') === 'ACME' &&
        req.params.get('context') === 'CREATE',
    );
    filteredReq.flush([
      {
        definition: {
          id: 'rule-1',
          name: 'Check Label',
          description: 'Ensures label exists',
          severity: 'ERROR',
          conditions: [],
          metadata: { tags: [], customProperties: {} },
          enabled: true,
        },
        priority: 100,
        company: 'ACME',
        configVersion: '1.0',
        context: 'CREATE',
        allConclusions: [],
      },
    ]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Check Label');

    // Switch version
    const versionSelect = fixture.nativeElement.querySelector('#expVersionSelect') as HTMLSelectElement;
    versionSelect.value = '1';
    versionSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpMock
      .expectOne(
        (req) => req.url === `${API_CONFIG.endpoints.knowledgeBases}/kb-1/versions/1/rules`,
      )
      .flush([]);
    fixture.detectChanges();
  });
});
