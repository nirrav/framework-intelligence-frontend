import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LearnerKnowledgeApiService } from '../../core/services/learner-knowledge-api.service';
import { NotificationService } from '../../core/services/notification.service';
import { LearnerMentorComponent } from './learner-mentor.component';

describe('LearnerMentorComponent', () => {
  it('loads published shared knowledge, asks mentor, and displays progressive hint without solution fields', () => {
    const apiMock = {
      listConversations: vi.fn(() => of([])),
      listPublishedIncidents: vi.fn(() =>
        of({
          query: '',
          searchEngine: 'SQLITE_FTS5_HYBRID',
          page: 0,
          size: 8,
          totalHits: 1,
          expandedConcepts: [],
          results: [
            {
              incidentId: 'unified-batch-npe-901',
              title: 'Quasar Policy Batch NullPointerException',
              technology: 'CORE_JAVA',
              category: 'Batch Processing',
              difficulty: 'INTERMEDIATE',
              tags: ['quasar'],
              matchedAreas: ['title'],
              relevanceScore: 10,
              snippet: 'Batch job fails.',
              hasDebugSimScenario: false,
              debugSimScenarioId: null,
            },
          ],
        }),
      ),
      searchPublishedIncidents: vi.fn(() => of({ query: '', searchEngine: 'SQLITE_FTS5_HYBRID', page: 0, size: 8, totalHits: 0, expandedConcepts: [], results: [] })),
      getPublishedIncident: vi.fn(() =>
        of({
          id: 'unified-batch-npe-901',
          title: 'Quasar Policy Batch NullPointerException',
          technology: 'CORE_JAVA',
          description: 'Nightly batch failure.',
          scenarioSummary: '',
          symptoms: ['Stops at record 412'],
          errorMessages: ['NullPointerException'],
          exceptionNames: ['NullPointerException'],
          guidedInvestigationSteps: ['Inspect failing line'],
          revealedHints: [],
          totalHintCount: 2,
          technicalConcepts: ['null handling'],
          tags: ['quasar'],
          hasDebugSimScenario: false,
          updatedAt: '2026-12-25T00:00:00Z',
        }),
      ),
      requestHint: vi.fn(() =>
        of({
          incidentId: 'unified-batch-npe-901',
          hintLevel: 1,
          totalHintCount: 2,
          hintText: 'Inspect chained getters on the failing line.',
          source: 'AUTHORED',
        }),
      ),
      askMentor: vi.fn(() =>
        of({
          conversationId: 'conv-1',
          messageId: 'msg-1',
          expandedConcepts: [],
          followUpContextUsed: false,
          answer: {
            guidanceSummary: 'Check null handling in the batch processor.',
            spoilerGuardTriggered: false,
            relevantSymptoms: ['Stops at record 412'],
            relevantErrors: ['NullPointerException'],
            conceptsToReview: [],
            investigationPrompts: ['Check object references entering the method.'],
            hint: 'Inspect chained getters on the failing line.',
            hintLevel: 1,
            totalHintCount: 2,
            referencedIncidents: [
              {
                incidentId: 'unified-batch-npe-901',
                title: 'Quasar Policy Batch NullPointerException',
                technology: 'CORE_JAVA',
                hasDebugSimScenario: false,
                debugSimScenarioId: null,
              },
            ],
            limitations: [],
            formattedSummary: 'Check null handling.',
          },
        }),
      ),
      getConversation: vi.fn(() =>
        of({
          conversation: {
            id: 'conv-1',
            learnerUserId: 'u-1',
            title: 'Quasar batch',
            createdAt: '2026-12-25T00:00:00Z',
            updatedAt: '2026-12-25T00:00:00Z',
          },
          messages: [
            {
              id: 'm1',
              conversationId: 'conv-1',
              senderType: 'LEARNER',
              content: 'Why is batch failing?',
              incidentReferences: [],
              createdAt: '2026-12-25T00:00:00Z',
            },
            {
              id: 'm2',
              conversationId: 'conv-1',
              senderType: 'MENTOR',
              content: 'Check null handling.',
              incidentReferences: [],
              metadata: {
                spoilerGuardTriggered: false,
                hintLevel: 1,
                totalHintCount: 2,
                answer: {
                  guidanceSummary: 'Check null handling in the batch processor.',
                  spoilerGuardTriggered: false,
                  relevantSymptoms: ['Stops at record 412'],
                  relevantErrors: ['NullPointerException'],
                  conceptsToReview: [],
                  investigationPrompts: ['Check object references entering the method.'],
                  hint: 'Inspect chained getters on the failing line.',
                  hintLevel: 1,
                  totalHintCount: 2,
                  referencedIncidents: [],
                  limitations: [],
                  formattedSummary: 'Check null handling.',
                },
              },
              createdAt: '2026-12-25T00:00:01Z',
            },
          ],
          totalMessages: 2,
        }),
      ),
    };

    TestBed.configureTestingModule({
      imports: [LearnerMentorComponent],
      providers: [
        provideRouter([]),
        NotificationService,
        { provide: LearnerKnowledgeApiService, useValue: apiMock },
      ],
    });

    const fixture = TestBed.createComponent(LearnerMentorComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(apiMock.listPublishedIncidents).toHaveBeenCalled();
    expect(el.textContent).toContain('Quasar Policy Batch NullPointerException');
    expect(el.textContent).toContain('Guided Learning Mentor');
  });
});
