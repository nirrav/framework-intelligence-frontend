import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  CertaintyLevel,
  ExplanationDetailLevel,
  ExplanationResult,
  InferenceExecutionResult,
  Investigation,
  InvestigationFact,
  KnowledgeBaseDefinition,
} from '../../core/models/api.models';
import { ExplanationService } from '../../core/services/explanation.service';
import { FactService } from '../../core/services/fact.service';
import { InferenceService } from '../../core/services/inference.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  buildFriendlyConclusionText,
  formatFactValue,
  getOperatorCode,
  humanizeEnum,
} from '../../core/utils/format.util';
import { DerivationNodeComponent } from '../../shared/components/derivation-node.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-learner-results',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    DerivationNodeComponent,
  ],
  template: `
    <div class="page">
      @if (loading()) {
        <div class="card">
          <app-loading-state message="Loading investigation results..."></app-loading-state>
        </div>
      } @else if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
        <a class="btn btn-secondary" routerLink="/learner/investigations">← Back to My Investigations</a>
      } @else if (investigation(); as inv) {
        <div class="page-header">
          <div>
            <a class="text-small text-secondary" routerLink="/learner/investigations">← My Investigations</a>
            <h1 class="page-title mt-2">{{ inv.name }}</h1>
            @if (inv.description) {
              <p class="page-subtitle">{{ inv.description }}</p>
            }
          </div>
          @if (inv.status === 'OPEN') {
            <button type="button" class="btn btn-primary" [disabled]="running()" (click)="runAgain()">
              {{ running() ? 'Running...' : 'Re-run Diagnosis' }}
            </button>
          }
        </div>

        @if (knowledgeBase() && !knowledgeBase()?.provenance?.verified) {
          <div class="alert alert-warning">
            Results use unverified knowledge ({{ inv.knowledgeBaseId }} v{{ inv.knowledgeBaseVersion }}).
            Confirm findings before making configuration changes.
          </div>
        }

        @if (!execution() && !running()) {
          <div class="card">
            <app-empty-state
              icon="◈"
              title="Run diagnosis to view findings"
              message="No active execution trace is in server memory right now. Click Run Diagnosis to evaluate your facts."
            >
              @if (inv.status === 'OPEN') {
                <button type="button" class="btn btn-primary" (click)="runAgain()">Run Diagnosis</button>
              }
            </app-empty-state>
          </div>
        } @else if (execution(); as res) {
          <!-- Detected issues & findings -->
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Findings &amp; Detected Issues</h2>
                <p class="card-subtitle">{{ res.rulesMatched }} finding(s) from {{ res.rulesEvaluated }} checks</p>
              </div>
              <app-status-badge
                [label]="humanizeEnum(res.status)"
                [tone]="res.status === 'COMPLETED' ? 'success' : 'warning'"
              ></app-status-badge>
            </div>
            <div class="card-body">
              @if (explanation()?.conclusionExplanations?.length) {
                <div class="findings-stack">
                  @for (conc of explanation()!.conclusionExplanations; track conc.conclusionCode + '-' + (conc.derivedFactId || '')) {
                    <article class="finding">
                      <div class="flex items-center gap-2 wrap">
                        <app-status-badge
                          [label]="conc.severity || 'INFO'"
                          [tone]="severityTone(conc.severity)"
                        ></app-status-badge>
                        <app-status-badge
                          [label]="'Certainty: ' + humanizeEnum(conc.certainty)"
                          [tone]="certaintyTone(conc.certainty)"
                        ></app-status-badge>
                      </div>
                      <p class="finding-text mt-2">
                        {{ friendlyText(conc.conclusionMessage, conc.conclusionCode, conc.supportingEvidence) }}
                      </p>
                      <p class="text-small text-secondary mt-2">{{ conc.certaintyRationale }}</p>

                      @if (conc.supportingEvidence.length > 0) {
                        <div class="flex gap-2 wrap mt-2">
                          <span class="text-small text-muted">Evidence:</span>
                          @for (ev of conc.supportingEvidence; track ev.evidenceId) {
                            <span class="code-chip">{{ ev.factName }} = {{ formatFactValue(ev.value) }}</span>
                          }
                        </div>
                      }

                      <details class="mt-2 text-small text-muted">
                        <summary style="cursor: pointer">Technical details</summary>
                        <div class="mt-2 mono">
                          Code: {{ conc.conclusionCode }} · Rule: {{ conc.producingRuleId || '—' }}
                        </div>
                      </details>
                    </article>
                  }
                </div>
              } @else {
                <p class="text-secondary">
                  No configuration issues were triggered from the information provided.
                </p>
              }
            </div>
          </section>

          <!-- Missing Information -->
          @if (missingFields().length > 0) {
            <section class="card">
              <div class="card-header">
                <h2 class="card-title">Missing Information</h2>
              </div>
              <div class="card-body-flush table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Missing Fact</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (miss of missingFields(); track miss.field) {
                      <tr>
                        <td class="mono text-small font-medium">{{ miss.field }}</td>
                        <td class="text-secondary">{{ miss.message }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>
          }

          <!-- Detailed Explanation -->
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">Detailed Explanation</h2>
              <select
                class="select"
                style="width: auto"
                [ngModel]="detailLevel()"
                (ngModelChange)="detailLevel.set($event); loadExplanation(res.executionId)"
                aria-label="Explanation detail level"
              >
                <option value="SUMMARY">Summary</option>
                <option value="STANDARD">Standard</option>
                <option value="DETAILED">Detailed</option>
              </select>
            </div>
            <div class="card-body">
              @if (loadingExplanation()) {
                <app-loading-state message="Loading explanation..." [compact]="true"></app-loading-state>
              } @else if (explanation(); as exp) {
                <p class="text-secondary">{{ exp.summary }}</p>

                @if (exp.limitations.length > 0) {
                  <div class="alert alert-warning mt-3">
                    <div>
                      <strong>Limitations:</strong>
                      <ul style="margin: 4px 0 0; padding-left: 18px">
                        @for (lim of exp.limitations; track $index) {
                          <li>{{ lim }}</li>
                        }
                      </ul>
                    </div>
                  </div>
                }

                @if (exp.conclusionExplanations.length > 0) {
                  <details class="mt-4">
                    <summary class="text-small font-medium text-secondary" style="cursor: pointer">
                      View reasoning chain and rule trace
                    </summary>
                    <div class="flex-col gap-3 mt-3">
                      @for (conc of exp.conclusionExplanations; track conc.conclusionCode + '-' + (conc.derivedFactId || '')) {
                        @if (conc.derivationChain) {
                          <app-derivation-node [node]="conc.derivationChain"></app-derivation-node>
                        }
                      }
                    </div>
                  </details>
                }
              }
            </div>
          </section>

          <details class="card" style="padding: 14px 20px">
            <summary class="text-small font-medium text-secondary" style="cursor: pointer">
              Technical execution details
            </summary>
            <dl class="detail-list mt-3">
              <dt>Execution ID</dt>
              <dd class="mono">{{ res.executionId }}</dd>
              <dt>Knowledge Base</dt>
              <dd class="mono">{{ res.knowledgeBaseId }} v{{ res.knowledgeBaseVersion }}</dd>
              <dt>Recorded Facts</dt>
              <dd>{{ facts().length }}</dd>
              <dt>Termination</dt>
              <dd class="mono">{{ res.terminationReason }}</dd>
            </dl>
          </details>
        }
      }
    </div>
  `,
  styles: `
    .findings-stack { display: flex; flex-direction: column; gap: 12px; }
    .finding {
      border: 1px solid var(--fie-border);
      border-left: 4px solid var(--fie-primary);
      border-radius: var(--fie-radius);
      padding: 14px 16px;
      background: var(--fie-surface-subtle);
    }
    .finding-text { font-size: 14.5px; font-weight: 500; color: var(--fie-text); }
  `,
})
export class LearnerResultsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly investigationService = inject(InvestigationService);
  private readonly factService = inject(FactService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly inferenceService = inject(InferenceService);
  private readonly explanationService = inject(ExplanationService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly running = signal(false);
  protected readonly loadingExplanation = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly investigation = signal<Investigation | null>(null);
  protected readonly facts = signal<InvestigationFact[]>([]);
  protected readonly knowledgeBase = signal<KnowledgeBaseDefinition | null>(null);
  protected readonly execution = signal<InferenceExecutionResult | null>(null);
  protected readonly explanation = signal<ExplanationResult | null>(null);
  protected readonly detailLevel = signal<ExplanationDetailLevel>('STANDARD');

  protected readonly missingFields = computed(() => {
    const map = new Map<string, { field: string; message: string }>();
    for (const ruleEval of this.execution()?.ruleEvaluations ?? []) {
      for (const cond of ruleEval.conditionResults ?? []) {
        if (cond.status === 'MISSING_FACT' && !map.has(cond.field)) {
          map.set(cond.field, {
            field: cond.field,
            message: cond.message || 'This information was not supplied.',
          });
        }
      }
    }
    return Array.from(map.values());
  });

  protected readonly formatFactValue = formatFactValue;
  protected readonly getOperatorCode = getOperatorCode;
  protected readonly humanizeEnum = humanizeEnum;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    if (!id) return;

    forkJoin({
      investigation: this.investigationService.getById(id),
      facts: this.factService.list(id),
    }).subscribe({
      next: ({ investigation, facts }) => {
        this.investigation.set(investigation);
        this.facts.set(facts);
        this.kbService
          .getVersion(investigation.knowledgeBaseId, investigation.knowledgeBaseVersion)
          .subscribe({
            next: (rec) => this.knowledgeBase.set(rec.knowledgeBase),
            error: () => {},
          });

        const refs = this.inferenceService.getRecentExecutionRefs(id);
        if (refs.length > 0) {
          this.inferenceService.getExecution(id, refs[0].executionId).subscribe({
            next: (res) => {
              this.execution.set(res);
              this.loadExplanation(res.executionId);
              this.loading.set(false);
            },
            error: () => this.loading.set(false),
          });
        } else {
          this.loading.set(false);
        }
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load investigation.');
        this.loading.set(false);
      },
    });
  }

  protected runAgain(): void {
    const inv = this.investigation();
    if (!inv || this.running()) return;
    this.running.set(true);
    this.inferenceService.execute(inv.id).subscribe({
      next: (res) => {
        this.execution.set(res);
        this.running.set(false);
        this.loadExplanation(res.executionId);
        this.notifications.success('Diagnosis complete', 'Updated results are ready.');
      },
      error: (err: Error) => {
        this.running.set(false);
        this.notifications.error('Diagnosis failed', err.message);
      },
    });
  }

  protected loadExplanation(executionId: string): void {
    const inv = this.investigation();
    if (!inv) return;
    this.loadingExplanation.set(true);
    this.explanationService
      .get(inv.id, executionId, { detailLevel: this.detailLevel() })
      .subscribe({
        next: (result) => {
          this.explanation.set(result);
          this.loadingExplanation.set(false);
        },
        error: () => this.loadingExplanation.set(false),
      });
  }

  protected friendlyText(
    message: string | null | undefined,
    code: string,
    evidence: { factName: string; value?: unknown }[] = [],
  ): string {
    return buildFriendlyConclusionText(message, code, evidence);
  }

  protected certaintyTone(level: CertaintyLevel): BadgeTone {
    switch (level) {
      case 'SUPPORTED': return 'success';
      case 'PARTIALLY_SUPPORTED': return 'warning';
      case 'CONFLICTING_EVIDENCE': return 'danger';
      default: return 'neutral';
    }
  }

  protected severityTone(severity: string | null | undefined): BadgeTone {
    switch (severity) {
      case 'CRITICAL':
      case 'ERROR': return 'danger';
      case 'WARNING': return 'warning';
      case 'INFO': return 'info';
      default: return 'neutral';
    }
  }
}
