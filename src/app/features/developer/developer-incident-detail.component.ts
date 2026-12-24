import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  DeveloperIncidentDetailView,
  SearchResultItem,
} from '../../core/models/incident-platform.models';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { formatDateTime } from '../../core/utils/format.util';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-developer-incident-detail',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent],
  template: `
    <div class="page">
      <div class="flex items-center justify-between gap-3 wrap">
        <a class="btn btn-secondary btn-sm" routerLink="/developer/incidents">
          ← Back to Incident Explorer
        </a>
        @if (incident(); as inc) {
          <a
            class="btn btn-primary btn-sm"
            routerLink="/developer/mentor"
            [queryParams]="{ q: 'Explain root cause and resolution for ' + inc.title }"
          >
            Ask Mentor About This Incident
          </a>
        }
      </div>

      @if (loading()) {
        <app-loading-state message="Loading incident details..."></app-loading-state>
      } @else if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      } @else if (incident(); as inc) {
        <!-- Overview -->
        <section class="card">
          <div class="card-body">
            <div class="flex items-center gap-2 wrap mb-2">
              <app-status-badge [label]="inc.technology" tone="info"></app-status-badge>
              @if (inc.category) {
                <app-status-badge [label]="inc.category" tone="neutral"></app-status-badge>
              }
              @if (inc.difficulty) {
                <app-status-badge [label]="inc.difficulty" tone="warning"></app-status-badge>
              }
              @if (inc.severity) {
                <app-status-badge
                  [label]="inc.severity"
                  [tone]="inc.severity === 'SEV-1' ? 'danger' : 'warning'"
                ></app-status-badge>
              }
            </div>
            <h1 class="page-title mt-2">{{ inc.title }}</h1>
            <div class="text-small text-muted mono mt-2">
              ID: {{ inc.id }}
              @if (inc.publishedAt) {
                · Published: {{ formatDateTime(inc.publishedAt) }}
              }
              · Updated: {{ formatDateTime(inc.updatedAt) }}
            </div>

            @if (inc.tags.length > 0) {
              <div class="flex wrap gap-2 mt-3">
                @for (tag of inc.tags; track tag) {
                  <span class="tag">{{ tag }}</span>
                }
              </div>
            }
          </div>
        </section>

        @if (inc.description || inc.scenarioSummary) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Description</h2></div>
            <div class="card-body">
              @if (inc.description) {
                <p class="detail-prose">{{ inc.description }}</p>
              }
              @if (inc.scenarioSummary && inc.scenarioSummary !== inc.description) {
                <p class="detail-prose text-secondary mt-3">{{ inc.scenarioSummary }}</p>
              }
            </div>
          </section>
        }

        @if (inc.symptoms.length > 0 || inc.expectedBehavior || inc.actualBehavior) {
          <div class="grid grid-2">
            @if (inc.symptoms.length > 0) {
              <section class="card">
                <div class="card-header"><h2 class="card-title">Symptoms</h2></div>
                <div class="card-body">
                  <ul class="detail-ul">
                    @for (s of inc.symptoms; track $index) {
                      <li>{{ s }}</li>
                    }
                  </ul>
                </div>
              </section>
            }

            @if (inc.expectedBehavior || inc.actualBehavior) {
              <section class="card">
                <div class="card-header"><h2 class="card-title">Expected vs. Actual Behavior</h2></div>
                <div class="card-body flex-col gap-3">
                  @if (inc.expectedBehavior) {
                    <div>
                      <div class="text-small font-semibold text-muted">Expected Behavior</div>
                      <p class="detail-prose mt-2">{{ inc.expectedBehavior }}</p>
                    </div>
                  }
                  @if (inc.actualBehavior) {
                    <div>
                      <div class="text-small font-semibold text-muted">Actual Behavior</div>
                      <p class="detail-prose mt-2">{{ inc.actualBehavior }}</p>
                    </div>
                  }
                </div>
              </section>
            }
          </div>
        }

        @if (inc.errorMessages.length > 0 || inc.exceptionNames.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Error Messages &amp; Exceptions</h2></div>
            <div class="card-body flex-col gap-3">
              @if (inc.exceptionNames.length > 0) {
                <div class="flex wrap gap-2">
                  @for (ex of inc.exceptionNames; track ex) {
                    <span class="code-chip">{{ ex }}</span>
                  }
                </div>
              }
              @if (inc.errorMessages.length > 0) {
                <ul class="detail-ul">
                  @for (msg of inc.errorMessages; track $index) {
                    <li class="mono text-small">{{ msg }}</li>
                  }
                </ul>
              }
            </div>
          </section>
        }

        @if (inc.stackTraces.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Stack Traces</h2></div>
            <div class="card-body flex-col gap-3">
              @for (trace of inc.stackTraces; track $index) {
                <pre class="code-block">{{ trace }}</pre>
              }
            </div>
          </section>
        }

        @if (inc.logMessages.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Logs</h2></div>
            <div class="card-body">
              <pre class="code-block">{{ inc.logMessages.join('\n') }}</pre>
            </div>
          </section>
        }

        @if (inc.sourceCodeSnippets.length > 0) {
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">Source Code Evidence</h2>
              @if (inc.fileNames.length > 0) {
                <div class="flex wrap gap-2">
                  @for (f of inc.fileNames; track f) {
                    <span class="code-chip">{{ f }}</span>
                  }
                </div>
              }
            </div>
            <div class="card-body flex-col gap-3">
              @for (snippet of inc.sourceCodeSnippets; track $index) {
                <pre class="code-block">{{ snippet }}</pre>
              }
            </div>
          </section>
        }

        @if (inc.evidenceSummaries.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Evidence</h2></div>
            <div class="card-body">
              <ul class="detail-ul">
                @for (ev of inc.evidenceSummaries; track $index) {
                  <li>{{ ev }}</li>
                }
              </ul>
            </div>
          </section>
        }

        @if (inc.investigationSteps.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Investigation Steps</h2></div>
            <div class="card-body">
              <ol class="detail-ul">
                @for (step of inc.investigationSteps; track $index) {
                  <li>{{ step }}</li>
                }
              </ol>
            </div>
          </section>
        }

        @if (inc.rootCause || inc.resolution || inc.correctedCode || inc.preventiveRecommendations.length > 0) {
          <section class="card resolution-card">
            <div class="card-header"><h2 class="card-title">Root Cause &amp; Resolution</h2></div>
            <div class="card-body flex-col gap-4">
              @if (inc.rootCause) {
                <div>
                  <div class="text-small font-semibold text-muted">Root Cause</div>
                  <p class="detail-prose mt-2">{{ inc.rootCause }}</p>
                </div>
              }
              @if (inc.resolution) {
                <div>
                  <div class="text-small font-semibold text-muted">Documented Resolution</div>
                  <p class="detail-prose mt-2">{{ inc.resolution }}</p>
                </div>
              }
              @if (inc.correctedCode) {
                <div>
                  <div class="text-small font-semibold text-muted mb-2">Corrected Code</div>
                  <pre class="code-block">{{ inc.correctedCode }}</pre>
                </div>
              }
              @if (inc.preventiveRecommendations.length > 0) {
                <div>
                  <div class="text-small font-semibold text-muted">Preventive Recommendations</div>
                  <ul class="detail-ul mt-2">
                    @for (rec of inc.preventiveRecommendations; track $index) {
                      <li>{{ rec }}</li>
                    }
                  </ul>
                </div>
              }
            </div>
          </section>
        }

        @if (inc.technicalConcepts.length > 0 || inc.dependencies.length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Technical Concepts &amp; Dependencies</h2></div>
            <div class="card-body flex-col gap-3">
              @if (inc.technicalConcepts.length > 0) {
                <div class="flex wrap gap-2">
                  @for (c of inc.technicalConcepts; track c) {
                    <span class="tag">{{ c }}</span>
                  }
                </div>
              }
              @if (inc.dependencies.length > 0) {
                <div class="flex wrap gap-2">
                  @for (d of inc.dependencies; track d) {
                    <span class="code-chip">{{ d }}</span>
                  }
                </div>
              }
            </div>
          </section>
        }

        @if (related().length > 0) {
          <section class="card">
            <div class="card-header"><h2 class="card-title">Related Incidents</h2></div>
            <div class="card-body">
              <div class="grid grid-2">
                @for (rel of related(); track rel.incidentId) {
                  <a
                    class="related-item"
                    [routerLink]="['/developer/incidents', rel.incidentId]"
                  >
                    <div class="flex items-center justify-between gap-2 wrap">
                      <strong>{{ rel.title }}</strong>
                      <app-status-badge [label]="rel.technology" tone="info"></app-status-badge>
                    </div>
                    <div class="text-small text-muted mono">{{ rel.incidentId }}</div>
                    @if (rel.matchExplanation) {
                      <div class="text-small text-secondary">{{ rel.matchExplanation }}</div>
                    }
                  </a>
                }
              </div>
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: `
    .detail-prose {
      font-size: 14px;
      line-height: 1.6;
      color: var(--fie-text);
      white-space: pre-wrap;
    }

    .detail-ul {
      margin: 0;
      padding-left: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13.5px;
      color: var(--fie-text);
      line-height: 1.5;
    }

    .code-block {
      margin: 0;
      padding: 14px;
      border-radius: var(--fie-radius);
      background: #0f172a;
      color: #e2e8f0;
      font-family: var(--fie-font-mono);
      font-size: 12.5px;
      line-height: 1.55;
      overflow-x: auto;
      white-space: pre-wrap;
    }

    .resolution-card {
      border-left: 4px solid #0f766e;
    }

    .related-item {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 12px 14px;
      border: 1px solid var(--fie-border);
      border-radius: var(--fie-radius);
      background: var(--fie-surface-subtle);
      color: var(--fie-text);
      text-decoration: none;
    }

    .related-item:hover {
      border-color: #0f766e;
      background: #f0fdfa;
      text-decoration: none;
    }

    .mb-2 {
      margin-bottom: 8px;
    }
  `,
})
export class DeveloperIncidentDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly developerApi = inject(DeveloperApiService);
  protected readonly formatDateTime = formatDateTime;

  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly incident = signal<DeveloperIncidentDetailView | null>(null);
  protected readonly related = signal<SearchResultItem[]>([]);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      if (!id) return;
      this.loadIncident(id);
    });
  }

  private loadIncident(id: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.related.set([]);
    this.developerApi.getIncident(id).subscribe({
      next: (inc) => {
        this.incident.set(inc);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.message ?? 'Unable to load incident details.');
        this.loading.set(false);
      },
    });
    this.developerApi
      .getRelatedIncidents(id, 5)
      .pipe(catchError(() => of([])))
      .subscribe((list) => this.related.set(list));
  }
}
