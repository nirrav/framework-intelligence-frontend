import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_CONFIG } from '../../core/config/api.config';
import { AskMentorResponse, MentorAnswer } from '../../core/models/incident-platform.models';
import { DeveloperMentorComponent } from './developer-mentor.component';
import {
  deduplicateReferences,
  humanizeTechnology,
  parseLegacyContent,
  tokenizeInlineText,
} from './mentor-format.util';

describe('DeveloperMentorComponent structured rendering & formatting', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeveloperMentorComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('tokenizes inline code, bold, and technical identifiers without raw markdown', () => {
    const segs = tokenizeInlineText(
      'Check \\*\\*RenewalNoticeJob.java\\*\\* for NullPointerException in buildRenewalNotice() and `primaryNominee`.',
    );
    expect(segs.some((s) => s.kind === 'strong' && s.value === 'RenewalNoticeJob.java')).toBe(true);
    expect(segs.some((s) => s.kind === 'code' && s.value === 'NullPointerException')).toBe(true);
    expect(segs.some((s) => s.kind === 'code' && s.value === 'buildRenewalNotice()')).toBe(true);
    expect(segs.some((s) => s.kind === 'code' && s.value === 'primaryNominee')).toBe(true);
  });

  it('parses legacy escaped markdown content into structured headings and lists', () => {
    const blocks = parseLegacyContent(
      '\\*\\*Problem Understanding:\\*\\* Policy batch failed.\n- [java-001] Check nominee field.\n1. Inspect logs.',
    );
    expect(blocks[0]).toEqual({ kind: 'heading', text: 'Problem Understanding' });
    expect(blocks[1]).toEqual({ kind: 'paragraph', text: 'Policy batch failed.' });
    expect(blocks[2]).toEqual({ kind: 'bullet', text: 'Check nominee field.' });
    expect(blocks[3]).toEqual({ kind: 'numbered', text: 'Inspect logs.' });
  });

  it('humanizes technologies and deduplicates incident references', () => {
    expect(humanizeTechnology('CORE_JAVA')).toBe('Core Java');
    expect(humanizeTechnology('SPRING_BOOT')).toBe('Spring Boot');
    const unique = deduplicateReferences([
      { incidentId: 'a', title: 'A', technology: 'CORE_JAVA' },
      { incidentId: 'a', title: 'A dup', technology: 'CORE_JAVA' },
      { incidentId: 'b', title: 'B', technology: 'SPRING_BOOT' },
    ]);
    expect(unique.map((u) => u.incidentId)).toEqual(['a', 'b']);
  });

  it('renders structured sections cleanly, hides IDs/scores, and toggles expandable content', () => {
    const fixture = TestBed.createComponent(DeveloperMentorComponent);
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([]);

    const answer: MentorAnswer = {
      shortAnswer:
        'I found 2 related incidents. The closest match involves a NullPointerException when reading primaryNominee.',
      relevantIncidents: [
        {
          incidentId: 'java-001-null-pointer-batch',
          title: 'NullPointerException During Policy Renewal Batch',
          technology: 'CORE_JAVA',
          technologyLabel: 'Core Java',
          relevanceExplanation: 'Missing primary nominee interrupted renewal notice generation.',
          confidenceLabel: 'High match',
          primaryMatch: true,
          relevanceScore: 202.5,
        },
      ],
      additionalIncidents: [
        {
          incidentId: 'java-004-batch-perf',
          title: 'Batch Processing Performance Degradation',
          technology: 'CORE_JAVA',
          technologyLabel: 'Core Java',
          relevanceExplanation: 'Batch runtime grew due to repeated queries.',
          confidenceLabel: 'Partial match',
          primaryMatch: false,
          relevanceScore: 8.5,
        },
      ],
      rootCauseItems: [
        {
          description: 'Unguarded call to policy.getPrimaryNominee().getContactEmail().',
          basis: 'DOCUMENTED',
          sourceIncidentId: 'java-001-null-pointer-batch',
          sourceIncidentTitle: 'NullPointerException During Policy Renewal Batch',
        },
      ],
      investigationSteps: [
        'Check batch logs for NullPointerException.',
        'Verify whether primaryNominee is null.',
      ],
      resolutionItems: [
        {
          description: 'Add null checks before reading nominee contact details.',
          sourceIncidentId: 'java-001-null-pointer-batch',
          sourceIncidentTitle: 'NullPointerException During Policy Renewal Batch',
        },
      ],
      additionalTechnicalDetails: [
        {
          label: 'Error message',
          value: 'java.lang.NullPointerException in buildRenewalNotice()',
        },
      ],
      possibleRootCauses: ['Unguarded call to policy.getPrimaryNominee().getContactEmail().'],
      supportingEvidence: ['Error message: java.lang.NullPointerException in buildRenewalNotice()'],
      recommendedInvestigationSteps: [
        'Check batch logs for NullPointerException.',
        'Verify whether primaryNominee is null.',
      ],
      documentedResolutions: ['Add null checks before reading nominee contact details.'],
      relatedTechnicalConcepts: ['Null Safety', 'Batch Isolation'],
      confidenceLevel: 'HIGH',
      limitations: ['Historical scenario; confirm against live logs before applying fixes.'],
      formattedSummary: 'Clean plain text fallback',
    };

    const response: AskMentorResponse = {
      conversationId: 'conv-1',
      messageId: 'msg-1',
      answer,
      expandedConcepts: ['renewal'],
      followUpContextUsed: false,
    };

    const comp = fixture.componentInstance as unknown as {
      draft: string;
      sendDraft: () => void;
    };
    comp.draft = 'My policy batch is failing';
    comp.sendDraft();
    fixture.detectChanges();

    const askReq = httpMock.expectOne(API_CONFIG.endpoints.developer.mentorAsk);
    askReq.flush(response);

    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([
      {
        id: 'conv-1',
        developerUserId: 'dev-1',
        title: 'My policy batch is failing',
        createdAt: '2026-12-25T00:00:00Z',
        updatedAt: '2026-12-25T00:00:00Z',
      },
    ]);

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';

    // Headings & clean content rendered
    expect(text).toContain('Short Answer');
    expect(text).toContain('Most Relevant Incident');
    expect(text).toContain('Possible Root Causes');
    expect(text).toContain('What to Check');
    expect(text).toContain('Known Solutions');
    expect(text).toContain('Limitations');
    expect(text).toContain('Core Java');
    expect(text).toContain('Documented');

    // Internal IDs, numeric scores, and raw markdown suppressed
    expect(text).not.toContain('java-001-null-pointer-batch');
    expect(text).not.toContain('202.5');
    expect(text).not.toContain('**');

    // Code formatting rendered safely via <code>
    const codes = Array.from(el.querySelectorAll('code.inline-code')).map((c) => c.textContent?.trim());
    expect(codes).toContain('NullPointerException');

    // Single clickable incident link pointing to /developer/incidents/{id}
    const links = Array.from(el.querySelectorAll('a.ref-card'));
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/developer/incidents/java-001-null-pointer-batch');

    // Expand additional incidents toggle reveals secondary card
    const expandBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('button.expand-toggle')).find((b) =>
      b.textContent?.includes('View more related incidents'),
    );
    expect(expandBtn).toBeTruthy();
    expandBtn!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('a.ref-card').length).toBe(2);
    expect(el.textContent).toContain('Batch Processing Performance Degradation');

    // Expand additional technical details toggle
    const detailsBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('button.expand-toggle')).find((b) =>
      b.textContent?.includes('Additional technical details'),
    );
    expect(detailsBtn).toBeTruthy();
    detailsBtn!.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Error message:');
    expect(el.textContent).toContain('Batch Isolation');
  });

  it('renders legacy escaped markdown messages without raw asterisks or duplicate cards', () => {
    const fixture = TestBed.createComponent(DeveloperMentorComponent);
    fixture.detectChanges();
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([
      {
        id: 'conv-legacy',
        developerUserId: 'dev-1',
        title: 'Old Batch Thread',
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      },
    ]);

    const comp = fixture.componentInstance as unknown as {
      selectConversation: (id: string) => void;
    };
    comp.selectConversation('conv-legacy');
    fixture.detectChanges();

    httpMock.expectOne(`${API_CONFIG.endpoints.developer.conversations}/conv-legacy?page=0&size=100`).flush({
      conversation: {
        id: 'conv-legacy',
        developerUserId: 'dev-1',
        title: 'Old Batch Thread',
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      },
      totalMessages: 2,
      messages: [
        {
          id: 'lm1',
          conversationId: 'conv-legacy',
          senderType: 'DEVELOPER',
          content: 'My policy batch is failing',
          incidentReferences: [],
          createdAt: '2026-12-20T00:00:00Z',
        },
        {
          id: 'lm2',
          conversationId: 'conv-legacy',
          senderType: 'MENTOR',
          content:
            '\\*\\*Problem Understanding:\\*\\* Batch failed.\n- [java-001] NullPointerException in buildRenewalNotice().',
          incidentReferences: [
            { incidentId: 'java-001', title: 'Policy Renewal Batch NPE', technology: 'CORE_JAVA' },
            { incidentId: 'java-001', title: 'Policy Renewal Batch NPE', technology: 'CORE_JAVA' },
          ],
          metadata: {},
          createdAt: '2026-12-20T00:00:01Z',
        },
      ],
    });

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(text).toContain('Problem Understanding');
    expect(text).toContain('Batch failed.');
    expect(text).not.toContain('\\*\\*');
    expect(text).not.toContain('**');
    expect(text).not.toContain('[java-001]');
    // Duplicate incidentReferences collapsed to 1 card
    expect(el.querySelectorAll('a.ref-card').length).toBe(1);
  });

  it('caps displayed primary incident cards at 3 even if more are returned', () => {
    const fixture = TestBed.createComponent(DeveloperMentorComponent);
    fixture.detectChanges();
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([]);

    const comp = fixture.componentInstance as unknown as {
      draft: string;
      sendDraft: () => void;
    };
    comp.draft = 'batch failure';
    comp.sendDraft();
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.developer.mentorAsk).flush({
      conversationId: 'conv-many',
      messageId: 'msg-many',
      answer: {
        shortAnswer: 'I found 5 related incidents.',
        relevantIncidents: [
          { incidentId: 'i1', title: 'One', technology: 'CORE_JAVA' },
          { incidentId: 'i2', title: 'Two', technology: 'CORE_JAVA' },
          { incidentId: 'i3', title: 'Three', technology: 'CORE_JAVA' },
          { incidentId: 'i4', title: 'Four', technology: 'CORE_JAVA' },
        ],
        additionalIncidents: [{ incidentId: 'i5', title: 'Five', technology: 'CORE_JAVA' }],
        rootCauseItems: [],
        investigationSteps: [],
        resolutionItems: [],
        additionalTechnicalDetails: [],
        possibleRootCauses: [],
        supportingEvidence: [],
        recommendedInvestigationSteps: [],
        documentedResolutions: [],
        relatedTechnicalConcepts: [],
        confidenceLevel: 'MEDIUM',
        limitations: [],
        formattedSummary: 'I found 5 related incidents.',
      },
      expandedConcepts: [],
      followUpContextUsed: false,
    });
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([]);

    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('a.ref-card').length).toBe(3);
  });

  it('handles empty retrieval response cleanly without extra sections', () => {
    const fixture = TestBed.createComponent(DeveloperMentorComponent);
    fixture.detectChanges();
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([]);

    const comp = fixture.componentInstance as unknown as {
      draft: string;
      sendDraft: () => void;
    };
    comp.draft = 'zyx unknown query';
    comp.sendDraft();
    fixture.detectChanges();

    httpMock.expectOne(API_CONFIG.endpoints.developer.mentorAsk).flush({
      conversationId: 'conv-empty',
      messageId: 'msg-empty',
      answer: {
        shortAnswer: "I couldn't find a published incident matching your question.",
        relevantIncidents: [],
        additionalIncidents: [],
        rootCauseItems: [],
        investigationSteps: ['Capture the exact exception from logs.'],
        resolutionItems: [],
        additionalTechnicalDetails: [],
        possibleRootCauses: [],
        supportingEvidence: [],
        recommendedInvestigationSteps: ['Capture the exact exception from logs.'],
        documentedResolutions: [],
        relatedTechnicalConcepts: [],
        confidenceLevel: 'NONE',
        limitations: ['No published incident matched.'],
        formattedSummary: "I couldn't find a published incident matching your question.",
      },
      expandedConcepts: [],
      followUpContextUsed: false,
    });
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([]);

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain("I couldn't find a published incident");
    expect(text).not.toContain('Most Relevant Incident');
    expect(text).not.toContain('Possible Root Causes');
    expect(text).not.toContain('Known Solutions');
    expect(text).not.toContain('Strong match');
  });

  it('shows follow-up badge when reloading a conversation with followUpContextUsed', () => {
    const fixture = TestBed.createComponent(DeveloperMentorComponent);
    fixture.detectChanges();
    httpMock.expectOne(API_CONFIG.endpoints.developer.conversations).flush([
      {
        id: 'conv-fu',
        developerUserId: 'dev-1',
        title: 'Batch Notes',
        createdAt: '2026-12-25T00:00:00Z',
        updatedAt: '2026-12-25T00:00:00Z',
      },
    ]);

    const comp = fixture.componentInstance as unknown as {
      selectConversation: (id: string) => void;
    };
    comp.selectConversation('conv-fu');
    fixture.detectChanges();

    httpMock.expectOne(`${API_CONFIG.endpoints.developer.conversations}/conv-fu?page=0&size=100`).flush({
      conversation: {
        id: 'conv-fu',
        developerUserId: 'dev-1',
        title: 'Batch Notes',
        createdAt: '2026-12-25T00:00:00Z',
        updatedAt: '2026-12-25T00:00:00Z',
      },
      totalMessages: 2,
      messages: [
        {
          id: 'm1',
          conversationId: 'conv-fu',
          senderType: 'DEVELOPER',
          content: 'What should I check first?',
          incidentReferences: [],
          createdAt: '2026-12-25T00:01:00Z',
        },
        {
          id: 'm2',
          conversationId: 'conv-fu',
          senderType: 'MENTOR',
          content: 'Start by checking logs.',
          incidentReferences: [],
          metadata: {
            followUpContextUsed: true,
            answer: {
              shortAnswer: 'Start by checking the batch logs for NullPointerException.',
              relevantIncidents: [],
              additionalIncidents: [],
              rootCauseItems: [],
              investigationSteps: ['Check batch logs for NullPointerException.'],
              resolutionItems: [],
              additionalTechnicalDetails: [],
              possibleRootCauses: [],
              supportingEvidence: [],
              recommendedInvestigationSteps: ['Check batch logs for NullPointerException.'],
              documentedResolutions: [],
              relatedTechnicalConcepts: [],
              confidenceLevel: 'HIGH',
              limitations: ['Historical scenario.'],
              formattedSummary: 'Start by checking the batch logs.',
            },
          },
          createdAt: '2026-12-25T00:01:01Z',
        },
      ],
    });

    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Follow-up');
    expect(text).toContain('Strong match');
    expect(text).toContain('Start by checking the batch logs');
  });
});
