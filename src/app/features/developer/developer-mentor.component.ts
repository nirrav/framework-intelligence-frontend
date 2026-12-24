import {
  AfterViewChecked,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap, finalize } from 'rxjs/operators';
import {
  AskMentorRequest,
  DeveloperConversationMessageRecord,
  DeveloperConversationRecord,
  IncidentReference,
  MentorAnswer,
  MentorDetailItem,
  MentorResolutionItem,
  RootCauseItem,
} from '../../core/models/incident-platform.models';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import {
  InlineSegment,
  LegacyBlock,
  deduplicateReferences,
  humanizeTechnology,
  parseLegacyContent,
  tokenizeInlineText,
} from './mentor-format.util';

@Component({
  selector: 'app-developer-mentor',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="mentor-shell">
      <aside class="conv-sidebar card" aria-label="Mentor conversations">
        <div class="conv-sidebar-head">
          <strong>Conversations</strong>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            [disabled]="creatingConversation()"
            (click)="startNewConversation()"
          >
            + New
          </button>
        </div>

        <div class="conv-list">
          @if (loadingConversations()) {
            <div class="conv-hint">Loading conversations...</div>
          } @else if (conversations().length === 0) {
            <div class="conv-hint">No saved conversations yet. Ask a question to start one.</div>
          } @else {
            @for (conv of conversations(); track conv.id) {
              <div
                class="conv-item"
                [class.active]="activeConversationId() === conv.id"
              >
                @if (renamingId() === conv.id) {
                  <form class="rename-form" (ngSubmit)="saveRename(conv.id)">
                    <input
                      type="text"
                      class="input rename-input"
                      aria-label="Conversation title"
                      [(ngModel)]="renameDraft"
                      [name]="'rename-' + conv.id"
                    />
                    <div class="flex gap-2">
                      <button type="submit" class="btn btn-primary btn-sm">Save</button>
                      <button
                        type="button"
                        class="btn btn-ghost btn-sm"
                        (click)="renamingId.set(null)"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                } @else {
                  <button
                    type="button"
                    class="conv-select-btn"
                    (click)="selectConversation(conv.id)"
                  >
                    <span class="conv-title">{{ conv.title }}</span>
                    <span class="conv-date">{{ formatDateTime(conv.updatedAt) }}</span>
                  </button>
                  <div class="conv-item-actions">
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      title="Rename conversation"
                      (click)="beginRename(conv)"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm conv-del-btn"
                      title="Delete conversation"
                      (click)="deleteTarget.set(conv)"
                    >
                      Delete
                    </button>
                  </div>
                }
              </div>
            }
          }
        </div>
      </aside>

      <section class="chat-panel card">
        <header class="chat-head">
          <div>
            <h1 class="chat-title">Developer Mentor</h1>
            <p class="chat-subtitle">
              Practical troubleshooting guidance grounded in published incidents.
            </p>
          </div>

          <div class="chat-filters">
            <input
              type="text"
              class="input filter-input"
              placeholder="Technology (optional)"
              aria-label="Filter by technology"
              [ngModel]="filterTechnology()"
              (ngModelChange)="filterTechnology.set($event)"
            />
            <input
              type="text"
              class="input filter-input"
              placeholder="Category (optional)"
              aria-label="Filter by category"
              [ngModel]="filterCategory()"
              (ngModelChange)="filterCategory.set($event)"
            />
            <select
              class="select filter-input"
              aria-label="Filter by difficulty"
              [ngModel]="filterDifficulty()"
              (ngModelChange)="filterDifficulty.set($event)"
            >
              <option value="">Any difficulty</option>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
              <option value="EXPERT">Expert</option>
            </select>
          </div>
        </header>

        @if (chatError()) {
          <div class="alert alert-danger chat-alert" role="alert">{{ chatError() }}</div>
        }

        <div #messagesViewport class="chat-messages">
          @if (loadingMessages()) {
            <app-loading-state message="Loading conversation history..."></app-loading-state>
          } @else if (messages().length === 0) {
            <div class="chat-empty">
              <h2>Ask a troubleshooting question</h2>
              <p>
                Describe a failure, exception, or symptom. I will search published incidents and
                summarize the most likely causes, checks, and documented fixes.
              </p>
              <div class="sample-prompts">
                @for (prompt of suggestedPrompts; track prompt) {
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    [disabled]="sending()"
                    (click)="sendPrompt(prompt)"
                  >
                    {{ prompt }}
                  </button>
                }
              </div>
            </div>
          } @else {
            @for (msg of messages(); track msg.id) {
              @if (msg.senderType === 'DEVELOPER') {
                <article class="msg msg-dev">
                  <div class="msg-meta">
                    <strong>You</strong>
                    <span class="msg-ts">{{ formatDateTime(msg.createdAt) }}</span>
                  </div>
                  <p class="msg-user-text">{{ msg.content }}</p>
                </article>
              } @else {
                <article class="msg msg-mentor">
                  <div class="msg-meta">
                    <span class="mentor-avatar" aria-hidden="true">M</span>
                    <strong>Developer Mentor</strong>
                    @if (getConfidenceLabel(msg); as conf) {
                      <app-status-badge
                        [label]="conf.label"
                        [tone]="conf.tone"
                      ></app-status-badge>
                    }
                    @if (msg.metadata?.followUpContextUsed) {
                      <app-status-badge label="Follow-up" tone="info"></app-status-badge>
                    }
                    <span class="msg-ts">{{ formatDateTime(msg.createdAt) }}</span>
                  </div>

                  @if (getAnswer(msg); as ans) {
                    <div class="answer-sections">
                      @if (getShortAnswer(ans); as summary) {
                        <section class="ans-section ans-short">
                          <h3 class="ans-heading">Short Answer</h3>
                          <p class="ans-lead">
                            @for (seg of tokenize(summary); track $index) {
                              @if (seg.kind === 'strong') {
                                <strong>{{ seg.value }}</strong>
                              } @else if (seg.kind === 'code') {
                                <code class="inline-code">{{ seg.value }}</code>
                              } @else {
                                {{ seg.value }}
                              }
                            }
                          </p>
                        </section>
                      }

                      @if (getPrimaryIncidents(msg, ans).length > 0) {
                        <section class="ans-section">
                          <h3 class="ans-heading">
                            {{ getPrimaryIncidents(msg, ans).length === 1 ? 'Most Relevant Incident' : 'Most Relevant Incidents' }}
                          </h3>
                          <div class="ref-grid">
                            @for (ref of getPrimaryIncidents(msg, ans); track ref.incidentId) {
                              <a
                                class="ref-card"
                                [routerLink]="['/developer/incidents', ref.incidentId]"
                              >
                                <div class="ref-card-head">
                                  <span class="ref-title">{{ ref.title }}</span>
                                  <span class="ref-badges">
                                    <span class="tech-chip">{{ techLabel(ref) }}</span>
                                    @if (ref.confidenceLabel) {
                                      <span
                                        class="conf-chip"
                                        [class.conf-high]="isHighMatch(ref.confidenceLabel)"
                                        [class.conf-low]="isLowMatch(ref.confidenceLabel)"
                                      >
                                        {{ ref.confidenceLabel }}
                                      </span>
                                    }
                                  </span>
                                </div>
                                @if (ref.relevanceExplanation) {
                                  <p class="ref-explanation">
                                    @for (seg of tokenize(ref.relevanceExplanation); track $index) {
                                      @if (seg.kind === 'code') {
                                        <code class="inline-code">{{ seg.value }}</code>
                                      } @else if (seg.kind === 'strong') {
                                        <strong>{{ seg.value }}</strong>
                                      } @else {
                                        {{ seg.value }}
                                      }
                                    }
                                  </p>
                                } @else if (ref.relevantSymptomOrError) {
                                  <p class="ref-explanation">{{ ref.relevantSymptomOrError }}</p>
                                }
                              </a>
                            }
                          </div>
                        </section>
                      }

                      @if (getRootCauses(ans).length > 0) {
                        <section class="ans-section">
                          <h3 class="ans-heading">Possible Root Causes</h3>
                          <ul class="ans-list">
                            @for (rc of getRootCauses(ans); track $index) {
                              <li>
                                <span
                                  class="basis-pill"
                                  [class.basis-documented]="rc.basis === 'DOCUMENTED'"
                                >
                                  {{ rc.basis === 'DOCUMENTED' ? 'Documented' : 'Related' }}
                                </span>
                                <span class="li-body">
                                  @for (seg of tokenize(rc.description); track $index) {
                                    @if (seg.kind === 'code') {
                                      <code class="inline-code">{{ seg.value }}</code>
                                    } @else if (seg.kind === 'strong') {
                                      <strong>{{ seg.value }}</strong>
                                    } @else {
                                      {{ seg.value }}
                                    }
                                  }
                                </span>
                              </li>
                            }
                          </ul>
                        </section>
                      }

                      @if (getInvestigationSteps(ans).length > 0) {
                        <section class="ans-section">
                          <h3 class="ans-heading">What to Check</h3>
                          <ol class="ans-ordered">
                            @for (step of getInvestigationSteps(ans); track $index) {
                              <li>
                                @for (seg of tokenize(step); track $index) {
                                  @if (seg.kind === 'code') {
                                    <code class="inline-code">{{ seg.value }}</code>
                                  } @else if (seg.kind === 'strong') {
                                    <strong>{{ seg.value }}</strong>
                                  } @else {
                                    {{ seg.value }}
                                  }
                                }
                              </li>
                            }
                          </ol>
                        </section>
                      }

                      @if (getResolutions(ans).length > 0) {
                        <section class="ans-section ans-solution">
                          <h3 class="ans-heading">Known Solutions</h3>
                          <ul class="ans-list plain">
                            @for (res of getResolutions(ans); track $index) {
                              <li>
                                @for (seg of tokenize(res.description); track $index) {
                                  @if (seg.kind === 'code') {
                                    <code class="inline-code">{{ seg.value }}</code>
                                  } @else if (seg.kind === 'strong') {
                                    <strong>{{ seg.value }}</strong>
                                  } @else {
                                    {{ seg.value }}
                                  }
                                }
                              </li>
                            }
                          </ul>
                        </section>
                      }

                      @if (getAdditionalIncidents(ans).length > 0) {
                        <section class="ans-section ans-expand-section">
                          <button
                            type="button"
                            class="expand-toggle"
                            [attr.aria-expanded]="isAdditionalOpen(msg.id)"
                            (click)="toggleAdditionalIncidents(msg.id)"
                          >
                            <span>
                              {{
                                isAdditionalOpen(msg.id)
                                  ? 'Hide additional related incidents'
                                  : 'View more related incidents (' + getAdditionalIncidents(ans).length + ')'
                              }}
                            </span>
                            <span class="expand-chevron">{{ isAdditionalOpen(msg.id) ? '−' : '+' }}</span>
                          </button>
                          @if (isAdditionalOpen(msg.id)) {
                            <div class="ref-grid mt-2">
                              @for (ref of getAdditionalIncidents(ans); track ref.incidentId) {
                                <a
                                  class="ref-card ref-card-secondary"
                                  [routerLink]="['/developer/incidents', ref.incidentId]"
                                >
                                  <div class="ref-card-head">
                                    <span class="ref-title">{{ ref.title }}</span>
                                    <span class="ref-badges">
                                      <span class="tech-chip">{{ techLabel(ref) }}</span>
                                      @if (ref.confidenceLabel) {
                                        <span class="conf-chip conf-low">{{ ref.confidenceLabel }}</span>
                                      }
                                    </span>
                                  </div>
                                  @if (ref.relevanceExplanation) {
                                    <p class="ref-explanation">{{ ref.relevanceExplanation }}</p>
                                  }
                                </a>
                              }
                            </div>
                          }
                        </section>
                      }

                      @if (hasTechnicalDetails(ans)) {
                        <section class="ans-section ans-expand-section">
                          <button
                            type="button"
                            class="expand-toggle"
                            [attr.aria-expanded]="isDetailsOpen(msg.id)"
                            (click)="toggleTechnicalDetails(msg.id)"
                          >
                            <span>
                              {{
                                isDetailsOpen(msg.id)
                                  ? 'Hide additional technical details'
                                  : 'Additional technical details'
                              }}
                            </span>
                            <span class="expand-chevron">{{ isDetailsOpen(msg.id) ? '−' : '+' }}</span>
                          </button>
                          @if (isDetailsOpen(msg.id)) {
                            <div class="details-body">
                              @if (getTechnicalDetails(ans).length > 0) {
                                <ul class="details-list">
                                  @for (item of getTechnicalDetails(ans); track $index) {
                                    <li>
                                      <span class="detail-label">{{ item.label }}:</span>
                                      <span class="detail-value">
                                        @for (seg of tokenize(item.value); track $index) {
                                          @if (seg.kind === 'code') {
                                            <code class="inline-code">{{ seg.value }}</code>
                                          } @else {
                                            {{ seg.value }}
                                          }
                                        }
                                      </span>
                                    </li>
                                  }
                                </ul>
                              }
                              @if (ans.relatedTechnicalConcepts.length > 0) {
                                <div class="concept-row">
                                  @for (c of ans.relatedTechnicalConcepts; track c) {
                                    <span class="tag">{{ c }}</span>
                                  }
                                </div>
                              }
                            </div>
                          }
                        </section>
                      }

                      @if (ans.limitations.length > 0) {
                        <section class="ans-limitations">
                          <h3 class="ans-heading">Limitations</h3>
                          <ul class="ans-list plain">
                            @for (item of ans.limitations; track $index) {
                              <li>{{ item }}</li>
                            }
                          </ul>
                        </section>
                      }
                    </div>
                  } @else {
                    <div class="answer-sections">
                      @for (block of parseLegacy(msg.content); track $index) {
                        @if (block.kind === 'heading') {
                          <h3 class="ans-heading legacy-heading">{{ block.text }}</h3>
                        } @else if (block.kind === 'bullet') {
                          <div class="legacy-li">
                            <span class="legacy-dot">•</span>
                            <span>
                              @for (seg of tokenize(block.text); track $index) {
                                @if (seg.kind === 'code') {
                                  <code class="inline-code">{{ seg.value }}</code>
                                } @else if (seg.kind === 'strong') {
                                  <strong>{{ seg.value }}</strong>
                                } @else {
                                  {{ seg.value }}
                                }
                              }
                            </span>
                          </div>
                        } @else if (block.kind === 'numbered') {
                          <div class="legacy-li">
                            <span>
                              @for (seg of tokenize(block.text); track $index) {
                                @if (seg.kind === 'code') {
                                  <code class="inline-code">{{ seg.value }}</code>
                                } @else if (seg.kind === 'strong') {
                                  <strong>{{ seg.value }}</strong>
                                } @else {
                                  {{ seg.value }}
                                }
                              }
                            </span>
                          </div>
                        } @else {
                          <p class="ans-lead">
                            @for (seg of tokenize(block.text); track $index) {
                              @if (seg.kind === 'code') {
                                <code class="inline-code">{{ seg.value }}</code>
                              } @else if (seg.kind === 'strong') {
                                <strong>{{ seg.value }}</strong>
                              } @else {
                                {{ seg.value }}
                              }
                            }
                          </p>
                        }
                      }

                      @if (getLegacyRefs(msg).length > 0) {
                        <section class="ans-section">
                          <h3 class="ans-heading">Related Incidents</h3>
                          <div class="ref-grid">
                            @for (ref of getLegacyRefs(msg); track ref.incidentId) {
                              <a
                                class="ref-card"
                                [routerLink]="['/developer/incidents', ref.incidentId]"
                              >
                                <div class="ref-card-head">
                                  <span class="ref-title">{{ ref.title }}</span>
                                  <span class="tech-chip">{{ techLabel(ref) }}</span>
                                </div>
                              </a>
                            }
                          </div>
                        </section>
                      }
                    </div>
                  }
                </article>
              }
            }
          }

          @if (sending()) {
            <div class="mentor-pending" role="status">
              <span class="spinner"></span>
              <span>Looking up matching incidents and preparing a clear answer...</span>
            </div>
          }
        </div>

        <footer class="chat-foot">
          <form class="chat-form" (ngSubmit)="sendDraft()">
            <input
              type="text"
              class="input"
              name="question"
              placeholder="Ask about a batch failure, error, rollback, or follow-up question..."
              aria-label="Ask the Developer Mentor"
              [(ngModel)]="draft"
              [disabled]="sending()"
            />
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="sending() || !draft.trim()"
            >
              {{ sending() ? 'Sending...' : 'Send' }}
            </button>
          </form>
        </footer>
      </section>
    </div>

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Delete conversation?"
      [message]="'Permanently delete &quot;' + (deleteTarget()?.title ?? '') + '&quot; and all its messages?'"
      confirmLabel="Delete"
      [destructive]="true"
      [busy]="deleting()"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    ></app-confirm-dialog>
  `,
  styles: `
    .mentor-shell{display:grid;grid-template-columns:280px minmax(0,1fr);gap:16px;height:calc(100vh - 118px);min-height:560px}
    @media (max-width:960px){.mentor-shell{grid-template-columns:1fr;height:auto}}
    .conv-sidebar,.chat-panel{display:flex;flex-direction:column;overflow:hidden}
    .chat-panel{min-height:540px}
    .conv-sidebar-head{padding:14px 16px;border-bottom:1px solid var(--fie-border);display:flex;align-items:center;justify-content:space-between}
    .conv-list{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px}
    .conv-hint{font-size:12.5px;color:var(--fie-text-muted);padding:12px}
    .conv-item{border:1px solid var(--fie-border);border-radius:var(--fie-radius);padding:9px 10px;background:var(--fie-surface);display:flex;flex-direction:column;gap:6px}
    .conv-item.active{border-color:#0f766e;background:#f0fdfa}
    .conv-select-btn{background:transparent;border:0;padding:0;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:2px}
    .conv-title{font-size:13px;font-weight:600;color:var(--fie-text);word-break:break-word}
    .conv-date{font-size:11.5px;color:var(--fie-text-muted)}
    .conv-item-actions{display:flex;gap:4px;justify-content:flex-end}
    .conv-del-btn{color:var(--fie-danger-text)}
    .rename-form,.answer-sections{display:flex;flex-direction:column;gap:14px}
    .rename-form{gap:6px}
    .rename-input{padding:5px 8px;font-size:12.5px}
    .chat-head{padding:14px 18px;border-bottom:1px solid var(--fie-border);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .chat-title{font-size:18px;font-weight:700}
    .chat-subtitle{font-size:12.5px;color:var(--fie-text-secondary);margin-top:2px}
    .chat-filters{display:flex;gap:8px;flex-wrap:wrap}
    .filter-input{width:150px;padding:6px 9px;font-size:12.5px}
    .chat-alert{margin:12px 18px 0}
    .chat-messages{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:16px;background:var(--fie-bg,#f8fafc)}
    .chat-empty{margin:auto;max-width:560px;text-align:center;display:flex;flex-direction:column;gap:10px;padding:24px}
    .chat-empty h2{font-size:19px}
    .chat-empty p,.ref-explanation{font-size:13px;color:var(--fie-text-secondary);line-height:1.45;margin:0}
    .sample-prompts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:10px}
    .msg{border:1px solid var(--fie-border);border-radius:10px;padding:14px 16px}
    .msg-dev{background:#f0fdfa;border-color:#99f6e4;align-self:flex-end;max-width:78%;min-width:180px}
    .msg-mentor{background:var(--fie-surface);border-color:var(--fie-border-strong)}
    .msg-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--fie-text-secondary);margin-bottom:10px}
    .mentor-avatar{width:22px;height:22px;border-radius:6px;background:var(--fie-primary,#1e40af);color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
    .msg-ts{margin-left:auto;color:var(--fie-text-muted);font-size:11.5px}
    .msg-user-text,.ans-lead{font-size:14px;color:var(--fie-text);line-height:1.55;margin:0}
    .msg-user-text{white-space:pre-wrap}
    .ans-section{padding-top:12px;border-top:1px solid var(--fie-border)}
    .ans-short{padding-top:0;border-top:0}
    .ans-heading{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--fie-text-muted);margin:0 0 8px}
    .ans-list,.ans-ordered,.details-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:7px}
    .ans-ordered{list-style:decimal;padding-left:20px}
    .ans-list.plain{list-style:disc;padding-left:18px}
    .ans-list li,.ans-ordered li{font-size:13.5px;line-height:1.5}
    .ans-list li{display:flex;align-items:flex-start;gap:8px}
    .ans-list.plain li{display:list-item}
    .li-body{flex:1}
    .basis-pill,.tech-chip,.conf-chip{font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;background:#f1f5f9;color:#475569}
    .basis-pill{flex-shrink:0;margin-top:2px;font-size:10.5px;text-transform:uppercase}
    .basis-documented,.conf-chip.conf-high{background:#dcfce7;color:#166534}
    .tech-chip{background:#e0f2fe;color:#075985}
    .conf-chip.conf-low{background:#fef3c7;color:#92400e}
    .ans-solution,.ans-limitations{border-radius:8px;padding:11px 13px;border:1px solid #bbf7d0;background:#f0fdf4}
    .ans-solution .ans-heading{color:#166534}
    .ans-limitations{background:var(--fie-warning-bg,#fffbeb);border-color:var(--fie-warning-border,#fde68a)}
    .ans-limitations .ans-heading{color:#92400e}
    .ans-limitations li{font-size:13px;color:#78350f}
    .inline-code{font-family:ui-monospace,Consolas,monospace;font-size:12.5px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:4px;padding:1px 4px}
    .ref-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
    .ref-card{display:flex;flex-direction:column;gap:6px;padding:11px 13px;border-radius:8px;border:1px solid var(--fie-border-strong);background:var(--fie-surface-subtle,#f8fafc);color:var(--fie-text);text-decoration:none}
    .ref-card:hover{border-color:#0f766e;background:#f0fdfa;text-decoration:none}
    .ref-card-secondary{background:var(--fie-surface)}
    .ref-card-head{display:flex;flex-direction:column;gap:6px}
    .ref-title{font-size:14px;font-weight:600;color:#0f766e;line-height:1.35}
    .ref-badges,.concept-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .expand-toggle{width:100%;display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:8px;border:1px solid var(--fie-border);background:var(--fie-surface-subtle,#f8fafc);color:var(--fie-text-secondary);font-size:13px;font-weight:600;cursor:pointer}
    .expand-toggle:hover{border-color:#0f766e;color:var(--fie-text)}
    .details-body{margin-top:8px;padding:10px 12px;border-radius:8px;border:1px solid var(--fie-border);background:var(--fie-surface-subtle,#f8fafc);display:flex;flex-direction:column;gap:8px}
    .details-list li{font-size:13px;color:var(--fie-text-secondary)}
    .detail-label{font-weight:600;color:var(--fie-text);margin-right:6px}
    .legacy-heading{margin-top:4px}
    .legacy-li{display:flex;gap:8px;font-size:13.5px;line-height:1.5}
    .mentor-pending{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--fie-text-secondary);padding:8px 4px}
    .chat-foot{padding:12px 16px;border-top:1px solid var(--fie-border);background:var(--fie-surface)}
    .chat-form{display:flex;gap:10px}
    .mt-2{margin-top:8px}
    @media (max-width:640px){.filter-input,.chat-filters{width:100%}.msg-dev{max-width:95%}}
  `,
})
export class DeveloperMentorComponent implements OnInit, AfterViewChecked, OnDestroy {
  private readonly developerApi = inject(DeveloperApiService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly formatDateTime = formatDateTime;

  @ViewChild('messagesViewport') private viewport?: ElementRef<HTMLDivElement>;

  protected readonly conversations = signal<DeveloperConversationRecord[]>([]);
  protected readonly activeConversationId = signal<string | null>(null);
  protected readonly messages = signal<DeveloperConversationMessageRecord[]>([]);
  protected readonly loadingConversations = signal(true);
  protected readonly loadingMessages = signal(false);
  protected readonly creatingConversation = signal(false);
  protected readonly sending = signal(false);
  protected readonly chatError = signal<string | null>(null);

  protected readonly filterTechnology = signal('');
  protected readonly filterCategory = signal('');
  protected readonly filterDifficulty = signal('');

  protected readonly renamingId = signal<string | null>(null);
  protected renameDraft = '';
  protected readonly deleteTarget = signal<DeveloperConversationRecord | null>(null);
  protected readonly deleting = signal(false);

  private readonly expandedAdditional = signal<Set<string>>(new Set());
  private readonly expandedDetails = signal<Set<string>>(new Set());

  protected draft = '';

  protected readonly suggestedPrompts: readonly string[] = [
    'My policy batch is failing',
    'What causes this NullPointerException?',
    'Why is my Spring transaction rolling back?',
    'Why is an Angular API response empty?',
  ];

  private lastMessageCount = 0;
  private readonly ask$ = new Subject<AskMentorRequest>();
  private readonly subs = new Subscription();

  ngOnInit(): void {
    this.subs.add(
      this.ask$
        .pipe(
          exhaustMap((req) => {
            this.sending.set(true);
            this.chatError.set(null);
            return this.developerApi.askMentor(req).pipe(
              finalize(() => this.sending.set(false)),
            );
          }),
        )
        .subscribe({
          next: (res) => {
            this.activeConversationId.set(res.conversationId);
            const mentorMessage: DeveloperConversationMessageRecord = {
              id: res.messageId,
              conversationId: res.conversationId,
              senderType: 'MENTOR',
              content: res.answer?.formattedSummary ?? res.answer?.shortAnswer ?? '',
              incidentReferences: res.answer?.relevantIncidents ?? [],
              metadata: {
                answer: res.answer,
                expandedConcepts: res.expandedConcepts,
                followUpContextUsed: res.followUpContextUsed,
              },
              createdAt: new Date().toISOString(),
            };
            this.messages.update((prev) =>
              prev.map((m) =>
                m.conversationId === 'new' ? { ...m, conversationId: res.conversationId } : m,
              ).concat(mentorMessage),
            );
            this.refreshConversationsList();
            void this.router.navigate([], {
              queryParams: { conversationId: res.conversationId, q: null },
              queryParamsHandling: 'merge',
              replaceUrl: true,
            });
          },
          error: (err) => {
            const msg = err?.message ?? 'Unable to reach Developer Mentor.';
            this.chatError.set(msg);
            this.notifications.error('Mentor request failed', msg);
          },
        }),
    );

    this.loadConversations(true);
  }

  ngAfterViewChecked(): void {
    const count = this.messages().length;
    if (count !== this.lastMessageCount && this.viewport?.nativeElement) {
      this.lastMessageCount = count;
      const el = this.viewport.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected startNewConversation(): void {
    if (this.creatingConversation()) return;
    this.creatingConversation.set(true);
    this.chatError.set(null);
    this.developerApi
      .createConversation('New Troubleshooting Session')
      .pipe(finalize(() => this.creatingConversation.set(false)))
      .subscribe({
        next: (conv) => {
          this.conversations.update((list) => [conv, ...list]);
          this.activeConversationId.set(conv.id);
          this.messages.set([]);
          this.lastMessageCount = 0;
          this.expandedAdditional.set(new Set());
          this.expandedDetails.set(new Set());
          void this.router.navigate([], {
            queryParams: { conversationId: conv.id },
            replaceUrl: true,
          });
        },
        error: (err) => {
          this.notifications.error('Unable to create conversation', err?.message ?? 'Try again.');
        },
      });
  }

  protected selectConversation(conversationId: string): void {
    if (this.activeConversationId() === conversationId && this.messages().length > 0) return;
    this.activeConversationId.set(conversationId);
    this.chatError.set(null);
    this.expandedAdditional.set(new Set());
    this.expandedDetails.set(new Set());
    void this.router.navigate([], {
      queryParams: { conversationId },
      replaceUrl: true,
    });
    this.loadConversationDetail(conversationId, true);
  }

  protected beginRename(conv: DeveloperConversationRecord): void {
    this.renamingId.set(conv.id);
    this.renameDraft = conv.title;
  }

  protected saveRename(conversationId: string): void {
    const title = this.renameDraft.trim();
    if (!title) return;
    this.developerApi.renameConversation(conversationId, title).subscribe({
      next: (updated) => {
        this.conversations.update((list) =>
          list.map((c) => (c.id === updated.id ? updated : c)),
        );
        this.renamingId.set(null);
        this.notifications.success('Conversation renamed');
      },
      error: (err) => {
        this.notifications.error('Rename failed', err?.message ?? 'Unable to rename conversation.');
      },
    });
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.developerApi
      .deleteConversation(target.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.conversations.update((list) => list.filter((c) => c.id !== target.id));
          if (this.activeConversationId() === target.id) {
            this.activeConversationId.set(null);
            this.messages.set([]);
            this.lastMessageCount = 0;
            void this.router.navigate([], { queryParams: {}, replaceUrl: true });
          }
          this.deleteTarget.set(null);
          this.notifications.success('Conversation deleted');
        },
        error: (err) => {
          this.notifications.error('Delete failed', err?.message ?? 'Unable to delete conversation.');
        },
      });
  }

  protected sendDraft(): void {
    const q = this.draft.trim();
    if (!q || this.sending()) return;
    this.draft = '';
    this.dispatchQuestion(q);
  }

  protected sendPrompt(prompt: string): void {
    if (this.sending()) return;
    this.dispatchQuestion(prompt);
  }

  protected getAnswer(msg: DeveloperConversationMessageRecord): MentorAnswer | null {
    const candidate = msg.metadata?.answer;
    if (candidate && typeof candidate === 'object') {
      return candidate;
    }
    return null;
  }

  protected getShortAnswer(ans: MentorAnswer): string {
    return (ans.shortAnswer ?? ans.problemUnderstanding ?? '').trim();
  }

  protected getPrimaryIncidents(
    msg: DeveloperConversationMessageRecord,
    ans: MentorAnswer,
  ): IncidentReference[] {
    const source =
      ans.relevantIncidents && ans.relevantIncidents.length > 0
        ? ans.relevantIncidents
        : msg.incidentReferences ?? [];
    return deduplicateReferences(source).slice(0, 3);
  }

  protected getAdditionalIncidents(ans: MentorAnswer): IncidentReference[] {
    const primaryIds = new Set((ans.relevantIncidents ?? []).map((r) => r.incidentId));
    const extras = (ans.additionalIncidents ?? []).filter((r) => !primaryIds.has(r.incidentId));
    return deduplicateReferences(extras);
  }

  protected getLegacyRefs(msg: DeveloperConversationMessageRecord): IncidentReference[] {
    return deduplicateReferences(msg.incidentReferences ?? []).slice(0, 3);
  }

  protected getRootCauses(ans: MentorAnswer): RootCauseItem[] {
    if (ans.rootCauseItems && ans.rootCauseItems.length > 0) {
      return ans.rootCauseItems.slice(0, 3);
    }
    return (ans.possibleRootCauses ?? []).slice(0, 3).map((text) => ({
      description: text,
      basis: text.toLowerCase().includes('documented') ? 'DOCUMENTED' : 'INFERRED',
    }));
  }

  protected getInvestigationSteps(ans: MentorAnswer): string[] {
    const steps =
      ans.investigationSteps && ans.investigationSteps.length > 0
        ? ans.investigationSteps
        : ans.recommendedInvestigationSteps ?? [];
    return steps.slice(0, 5);
  }

  protected getResolutions(ans: MentorAnswer): MentorResolutionItem[] {
    if (ans.resolutionItems && ans.resolutionItems.length > 0) {
      return ans.resolutionItems.slice(0, 3);
    }
    return (ans.documentedResolutions ?? []).slice(0, 3).map((description) => ({
      description,
    }));
  }

  protected getTechnicalDetails(ans: MentorAnswer): MentorDetailItem[] {
    if (ans.additionalTechnicalDetails && ans.additionalTechnicalDetails.length > 0) {
      return ans.additionalTechnicalDetails;
    }
    return (ans.supportingEvidence ?? []).map((value) => ({ label: 'Evidence', value }));
  }

  protected hasTechnicalDetails(ans: MentorAnswer): boolean {
    return (
      this.getTechnicalDetails(ans).length > 0 ||
      (ans.relatedTechnicalConcepts?.length ?? 0) > 0
    );
  }

  protected techLabel(ref: IncidentReference): string {
    return ref.technologyLabel?.trim() || humanizeTechnology(ref.technology);
  }

  protected isHighMatch(label: string): boolean {
    return label.toLowerCase().includes('high');
  }

  protected isLowMatch(label: string): boolean {
    return label.toLowerCase().includes('partial') || label.toLowerCase().includes('low');
  }

  protected getConfidenceLabel(
    msg: DeveloperConversationMessageRecord,
  ): { label: string; tone: 'success' | 'warning' | 'info' | 'neutral' } | null {
    const raw = (
      this.getAnswer(msg)?.confidenceLevel ??
      (typeof msg.metadata?.['confidenceLevel'] === 'string'
        ? (msg.metadata['confidenceLevel'] as string)
        : '')
    )
      .trim()
      .toUpperCase();
    if (!raw || raw === 'NONE') return null;
    if (raw.includes('HIGH') || raw.includes('STRONG')) {
      return { label: 'Strong match', tone: 'success' };
    }
    if (raw.includes('MED') || raw.includes('MOD')) {
      return { label: 'Moderate match', tone: 'info' };
    }
    if (raw.includes('LOW') || raw.includes('WEAK')) {
      return { label: 'Partial match', tone: 'warning' };
    }
    return { label: raw, tone: 'neutral' };
  }

  protected isAdditionalOpen(messageId: string): boolean {
    return this.expandedAdditional().has(messageId);
  }

  protected toggleAdditionalIncidents(messageId: string): void {
    this.expandedAdditional.update((prev) => {
      const next = new Set(prev);
      if (next.has(messageId)) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
  }

  protected isDetailsOpen(messageId: string): boolean {
    return this.expandedDetails().has(messageId);
  }

  protected toggleTechnicalDetails(messageId: string): void {
    this.expandedDetails.update((prev) => {
      const next = new Set(prev);
      if (next.has(messageId)) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
  }

  protected tokenize(text: string | null | undefined): InlineSegment[] {
    return tokenizeInlineText(text);
  }

  protected parseLegacy(content: string | null | undefined): LegacyBlock[] {
    return parseLegacyContent(content);
  }

  private dispatchQuestion(question: string): void {
    const optimistic: DeveloperConversationMessageRecord = {
      id: `pending-${Date.now()}`,
      conversationId: this.activeConversationId() ?? 'new',
      senderType: 'DEVELOPER',
      content: question,
      incidentReferences: [],
      createdAt: new Date().toISOString(),
    };
    this.messages.update((prev) => [...prev, optimistic]);
    this.ask$.next({
      question,
      conversationId: this.activeConversationId() || undefined,
      technology: this.filterTechnology().trim() || undefined,
      category: this.filterCategory().trim() || undefined,
      difficulty: this.filterDifficulty().trim() || undefined,
    });
  }

  private loadConversations(applyRouteParams: boolean): void {
    this.loadingConversations.set(true);
    this.developerApi.listConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        this.loadingConversations.set(false);
        if (applyRouteParams) {
          const qp = this.route.snapshot.queryParamMap;
          const convId = qp.get('conversationId');
          const initialQ = qp.get('q');
          if (convId) {
            this.activeConversationId.set(convId);
            this.loadConversationDetail(convId, true);
          } else if (initialQ && initialQ.trim()) {
            this.dispatchQuestion(initialQ.trim());
          }
        }
      },
      error: (err) => {
        this.loadingConversations.set(false);
        this.chatError.set(err?.message ?? 'Unable to load conversations.');
      },
    });
  }

  private refreshConversationsList(): void {
    this.developerApi.listConversations().subscribe({
      next: (list) => this.conversations.set(list),
      error: () => undefined,
    });
  }

  private loadConversationDetail(conversationId: string, showSpinner: boolean): void {
    if (showSpinner) this.loadingMessages.set(true);
    this.developerApi.getConversation(conversationId, 0, 100).subscribe({
      next: (detail) => {
        this.messages.set(detail.messages ?? []);
        this.loadingMessages.set(false);
      },
      error: (err) => {
        this.loadingMessages.set(false);
        this.chatError.set(err?.message ?? 'Unable to load conversation messages.');
      },
    });
  }
}
