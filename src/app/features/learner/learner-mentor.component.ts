import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import {
  LearnerConversationMessageRecord,
  LearnerConversationRecord,
  LearnerIncidentView,
  LearnerMentorAnswer,
  LearnerSearchResultItem,
} from '../../core/models/incident-platform.models';
import { LearnerKnowledgeApiService } from '../../core/services/learner-knowledge-api.service';
import { NotificationService } from '../../core/services/notification.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-learner-mentor',
  imports: [FormsModule, RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Guided Learning Mentor</h1>
          <p class="page-subtitle">
            Ask troubleshooting questions grounded in the shared incident knowledge base. Root causes and fixes remain hidden to support hands-on learning.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" (click)="startNewSession()">
            + New Session
          </button>
          <a class="btn btn-primary" routerLink="/debugsim">Launch DebugSim Lab</a>
        </div>
      </div>

      <div class="learner-mentor-grid">
        <aside class="card sessions-card">
          <div class="card-header">
            <h2 class="card-title">Recent Sessions</h2>
          </div>
          <div class="card-body-flush">
            @if (conversations().length === 0) {
              <div class="card-body text-small text-muted">
                Start by asking a question about any error, symptom, or technology.
              </div>
            } @else {
              <div class="session-list">
                @for (c of conversations(); track c.id) {
                  <button
                    type="button"
                    class="session-item"
                    [class.active]="activeConversationId() === c.id"
                    (click)="openConversation(c.id)"
                  >
                    <span class="session-title">{{ c.title }}</span>
                  </button>
                }
              </div>
            }
          </div>

          <div class="card-header" style="border-top: 1px solid var(--fie-border)">
            <h2 class="card-title">Published Topics</h2>
          </div>
          <div class="card-body">
            <form class="flex gap-2" (ngSubmit)="searchKnowledge()">
              <input
                type="search"
                class="input"
                name="kbQuery"
                placeholder="Search incidents..."
                [(ngModel)]="kbQuery"
              />
              <button type="submit" class="btn btn-secondary btn-sm">Go</button>
            </form>
            @if (searchingKb()) {
              <div class="mt-2"><app-loading-state message="Searching..."></app-loading-state></div>
            } @else if (kbResults().length > 0) {
              <div class="kb-list mt-3">
                @for (item of kbResults(); track item.incidentId) {
                  <button type="button" class="kb-item" (click)="inspectIncident(item.incidentId)">
                    <span class="font-semibold text-small">{{ item.title }}</span>
                    <span class="text-small text-muted">{{ item.technology }}</span>
                  </button>
                }
              </div>
            }
          </div>
        </aside>

        <section class="card chat-card">
          <div class="card-body chat-body">
            @if (errorMessage()) {
              <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
            }

            @if (messages().length === 0) {
              <app-empty-state
                icon="?"
                title="Ask your Guided Mentor"
                message="Describe a symptom, exception, or workflow. Your mentor will share concepts, safe clues, and progressive hints without spoiling the answer."
              ></app-empty-state>
              <div class="starter-prompts">
                @for (p of starterPrompts; track p) {
                  <button type="button" class="btn btn-secondary btn-sm" (click)="sendQuestion(p, false)">
                    {{ p }}
                  </button>
                }
              </div>
            } @else {
              <div class="msg-list">
                @for (msg of messages(); track msg.id) {
                  <article class="msg" [class.user]="msg.senderType === 'LEARNER'" [class.mentor]="msg.senderType === 'MENTOR'">
                    <div class="msg-header">
                      <strong>{{ msg.senderType === 'LEARNER' ? 'You' : 'Guided Mentor' }}</strong>
                      @if (msg.metadata?.spoilerGuardTriggered) {
                        <app-status-badge label="Spoiler Protected" tone="warning"></app-status-badge>
                      }
                    </div>

                    @if (msg.metadata?.answer; as ans) {
                      <p class="msg-text">{{ ans.guidanceSummary }}</p>

                      @if (ans.relevantErrors.length > 0) {
                        <div class="msg-section">
                          <div class="section-label">Key Errors / Exceptions</div>
                          <div class="flex gap-2 wrap">
                            @for (err of ans.relevantErrors; track err) {
                              <span class="code-chip">{{ err }}</span>
                            }
                          </div>
                        </div>
                      }

                      @if (ans.relevantSymptoms.length > 0) {
                        <div class="msg-section">
                          <div class="section-label">Observed Symptoms</div>
                          <ul class="bullet-list">
                            @for (s of ans.relevantSymptoms; track s) {
                              <li>{{ s }}</li>
                            }
                          </ul>
                        </div>
                      }

                      @if (ans.conceptsToReview.length > 0) {
                        <div class="msg-section">
                          <div class="section-label">Concepts to Review</div>
                          @for (c of ans.conceptsToReview; track c.title) {
                            <div class="concept-box">
                              <strong>{{ c.title }}</strong>
                              <p class="text-small text-secondary">{{ c.explanation }}</p>
                            </div>
                          }
                        </div>
                      }

                      @if (ans.investigationPrompts.length > 0) {
                        <div class="msg-section">
                          <div class="section-label">Guided Investigation Steps</div>
                          <ol class="bullet-list">
                            @for (step of ans.investigationPrompts; track step) {
                              <li>{{ step }}</li>
                            }
                          </ol>
                        </div>
                      }

                      @if (ans.referencedIncidents.length > 0) {
                        <div class="msg-section">
                          <div class="section-label">Related Published Knowledge</div>
                          <div class="flex gap-2 wrap">
                            @for (ref of ans.referencedIncidents; track ref.incidentId) {
                              <button type="button" class="btn btn-secondary btn-sm" (click)="inspectIncident(ref.incidentId)">
                                {{ ref.title }} ({{ ref.technology }})
                              </button>
                              @if (ref.hasDebugSimScenario && ref.debugSimScenarioId) {
                                <a class="btn btn-primary btn-sm" [routerLink]="['/debugsim/briefing', ref.debugSimScenarioId]">
                                  Open Lab Exercise
                                </a>
                              }
                            }
                          </div>
                        </div>
                      }

                      @if (ans.limitations.length > 0) {
                        <p class="text-small text-muted mt-2">{{ ans.limitations.join(' ') }}</p>
                      }
                    } @else {
                      <p class="msg-text">{{ msg.content }}</p>
                    }
                  </article>
                }
              </div>
            }

            @if (selectedIncident(); as inc) {
              <div class="detail-drawer card mt-3">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">{{ inc.title }}</h3>
                    <p class="card-subtitle">{{ inc.technology }} · {{ inc.difficulty || 'GENERAL' }}</p>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="selectedIncident.set(null)">Close</button>
                </div>
                <div class="card-body">
                  @if (inc.description) {
                    <p class="text-small">{{ inc.description }}</p>
                  }
                  @if (inc.revealedHints.length > 0) {
                    <div class="msg-section">
                      <div class="section-label">Revealed Hints ({{ inc.revealedHints.length }}/{{ inc.totalHintCount }})</div>
                      <ol class="bullet-list">
                        @for (h of inc.revealedHints; track $index) {
                          <li>{{ h }}</li>
                        }
                      </ol>
                    </div>
                  }
                  <div class="flex gap-2 wrap mt-3">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      [disabled]="requestingHint() || inc.revealedHints.length >= inc.totalHintCount"
                      (click)="revealNextHint(inc)"
                    >
                      {{
                        inc.revealedHints.length >= inc.totalHintCount
                          ? 'All hints revealed'
                          : requestingHint()
                            ? 'Loading hint...'
                            : 'Reveal Next Hint (' + inc.revealedHints.length + '/' + inc.totalHintCount + ')'
                      }}
                    </button>
                    @if (inc.hasDebugSimScenario && inc.debugSimScenarioId) {
                      <a class="btn btn-primary btn-sm" [routerLink]="['/debugsim/briefing', inc.debugSimScenarioId]">
                        Start Scored Investigation
                      </a>
                    }
                  </div>
                </div>
              </div>
            }
          </div>

          <form class="chat-input-bar" (ngSubmit)="sendCurrentInput(false)">
            <input
              type="text"
              class="input"
              name="question"
              placeholder="Ask about an error, symptom, or debugging step..."
              aria-label="Ask Guided Learning Mentor"
              [(ngModel)]="questionInput"
              [disabled]="asking()"
            />
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="asking() || (!questionInput.trim() && messages().length === 0)"
              (click)="requestFollowUpHint()"
            >
              Get Hint
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="asking() || !questionInput.trim()"
            >
              {{ asking() ? 'Thinking...' : 'Ask' }}
            </button>
          </form>
        </section>
      </div>
    </div>
  `,
  styles: `
    .learner-mentor-grid {
      display: grid;
      grid-template-columns: 290px minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }

    @media (max-width: 960px) {
      .learner-mentor-grid {
        grid-template-columns: 1fr;
      }
    }

    .session-list,
    .kb-list {
      display: flex;
      flex-direction: column;
    }

    .session-item,
    .kb-item {
      border: 0;
      border-bottom: 1px solid var(--fie-border);
      background: transparent;
      text-align: left;
      padding: 10px 14px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      color: var(--fie-text);
    }

    .session-item:hover,
    .session-item.active,
    .kb-item:hover {
      background: var(--fie-bg-muted, #f3f4f6);
    }

    .session-title {
      font-size: 13px;
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .chat-card {
      display: flex;
      flex-direction: column;
      min-height: 520px;
    }

    .chat-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .starter-prompts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
      margin-top: 8px;
    }

    .msg-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .msg {
      border: 1px solid var(--fie-border);
      border-radius: 10px;
      padding: 12px 14px;
    }

    .msg.user {
      background: #eff6ff;
      border-color: #bfdbfe;
      margin-left: 10%;
    }

    .msg.mentor {
      background: var(--fie-surface, #fff);
      margin-right: 4%;
    }

    .msg-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--fie-text-secondary);
    }

    .msg-text {
      margin: 0;
      line-height: 1.5;
      white-space: pre-wrap;
    }

    .msg-section {
      margin-top: 10px;
    }

    .section-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--fie-text-secondary);
      margin-bottom: 4px;
    }

    .bullet-list {
      margin: 0;
      padding-left: 18px;
      font-size: 13.5px;
      line-height: 1.5;
    }

    .concept-box {
      padding: 8px 10px;
      border-radius: 6px;
      background: var(--fie-bg-muted, #f9fafb);
      margin-top: 6px;
    }

    .chat-input-bar {
      display: flex;
      gap: 8px;
      padding: 12px 16px;
      border-top: 1px solid var(--fie-border);
    }

    .chat-input-bar .input {
      flex: 1;
    }
  `,
})
export class LearnerMentorComponent implements OnInit {
  private readonly api = inject(LearnerKnowledgeApiService);
  private readonly notifications = inject(NotificationService);

  protected readonly conversations = signal<LearnerConversationRecord[]>([]);
  protected readonly activeConversationId = signal<string | null>(null);
  protected readonly messages = signal<LearnerConversationMessageRecord[]>([]);
  protected readonly asking = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly kbResults = signal<LearnerSearchResultItem[]>([]);
  protected readonly searchingKb = signal(false);
  protected readonly selectedIncident = signal<LearnerIncidentView | null>(null);
  protected readonly requestingHint = signal(false);

  protected questionInput = '';
  protected kbQuery = '';
  private currentHintLevel = 0;

  protected readonly starterPrompts = [
    'Why is my policy batch failing with NullPointerException?',
    'How should I investigate a transaction rollback issue?',
    'What causes an Angular dashboard to show no data?',
  ];

  ngOnInit(): void {
    this.loadConversations();
    this.searchKnowledge();
  }

  protected loadConversations(): void {
    this.api.listConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        if (!this.activeConversationId() && list.length > 0) {
          this.openConversation(list[0].id);
        }
      },
      error: () => this.conversations.set([]),
    });
  }

  protected startNewSession(): void {
    this.activeConversationId.set(null);
    this.messages.set([]);
    this.currentHintLevel = 0;
    this.errorMessage.set(null);
  }

  protected openConversation(conversationId: string): void {
    this.activeConversationId.set(conversationId);
    this.errorMessage.set(null);
    this.api.getConversation(conversationId).subscribe({
      next: (detail) => {
        this.messages.set(detail.messages);
        const lastMentor = [...detail.messages].reverse().find((m) => m.senderType === 'MENTOR');
        this.currentHintLevel = Number(lastMentor?.metadata?.hintLevel ?? 0) || 0;
      },
      error: (err) => this.errorMessage.set(err?.message ?? 'Unable to load conversation.'),
    });
  }

  protected sendCurrentInput(requestHint: boolean): void {
    const q = this.questionInput.trim();
    if (!q || this.asking()) return;
    this.questionInput = '';
    this.sendQuestion(q, requestHint);
  }

  protected requestFollowUpHint(): void {
    const q = this.questionInput.trim() || 'Give me a hint for my next step';
    this.questionInput = '';
    this.sendQuestion(q, true);
  }

  protected sendQuestion(question: string, requestHint: boolean): void {
    if (this.asking()) return;
    this.asking.set(true);
    this.errorMessage.set(null);
    this.api
      .askMentor({
        question,
        conversationId: this.activeConversationId(),
        hintLevel: this.currentHintLevel,
        requestHint,
      })
      .pipe(finalize(() => this.asking.set(false)))
      .subscribe({
        next: (resp) => {
          this.activeConversationId.set(resp.conversationId);
          this.currentHintLevel = resp.answer.hintLevel;
          this.loadConversations();
          this.openConversation(resp.conversationId);
        },
        error: (err) => {
          this.errorMessage.set(err?.message ?? 'Unable to reach Guided Mentor.');
        },
      });
  }

  protected searchKnowledge(): void {
    this.searchingKb.set(true);
    const req$ = this.kbQuery.trim()
      ? this.api.searchPublishedIncidents({ q: this.kbQuery.trim(), size: 8 })
      : this.api.listPublishedIncidents({ size: 8 });
    req$.pipe(finalize(() => this.searchingKb.set(false))).subscribe({
      next: (res) => this.kbResults.set(res.results),
      error: () => this.kbResults.set([]),
    });
  }

  protected inspectIncident(incidentId: string): void {
    this.api.getPublishedIncident(incidentId, 0).subscribe({
      next: (view) => this.selectedIncident.set(view),
      error: (err) => this.notifications.error('Unavailable', err?.message ?? 'Incident could not be loaded.'),
    });
  }

  protected revealNextHint(inc: LearnerIncidentView): void {
    if (this.requestingHint()) return;
    this.requestingHint.set(true);
    const current = inc.revealedHints.length;
    this.api
      .requestHint(inc.id, current)
      .pipe(finalize(() => this.requestingHint.set(false)))
      .subscribe({
        next: (hint) => {
          this.selectedIncident.set({
            ...inc,
            revealedHints: [...inc.revealedHints, hint.hintText],
            totalHintCount: hint.totalHintCount,
          });
        },
        error: (err) => this.notifications.error('Hint failed', err?.message ?? 'Could not reveal hint.'),
      });
  }
}
