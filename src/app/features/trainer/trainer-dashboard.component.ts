import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { KnowledgeBaseDefinition, KnowledgeBaseSummary } from '../../core/models/api.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface KbOverviewRow {
  summary: KnowledgeBaseSummary;
  components: number;
  relationships: number;
  rules: number;
}

@Component({
  selector: 'app-trainer-dashboard',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Trainer Dashboard</h1>
          <p class="page-subtitle">Overview of registered knowledge bases and diagnostic coverage.</p>
        </div>
        <a class="btn btn-primary" routerLink="/trainer/add-knowledge">Add Knowledge</a>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="card">
          <app-loading-state message="Loading knowledge bases..."></app-loading-state>
        </div>
      } @else {
        <section class="stats-grid" aria-label="Knowledge summary">
          <div class="stat-card">
            <span class="stat-label">Knowledge Bases</span>
            <span class="stat-value">{{ rows().length }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Components</span>
            <span class="stat-value">{{ totalComponents() }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Relationships</span>
            <span class="stat-value">{{ totalRelationships() }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Diagnostic Rules</span>
            <span class="stat-value">{{ totalRules() }}</span>
          </div>
        </section>

        @if (rows().length === 0) {
          <div class="card">
            <app-empty-state
              icon="▤"
              title="No knowledge bases yet"
              message="Upload a YAML or JSON knowledge base to get started."
            >
              <a class="btn btn-primary" routerLink="/trainer/add-knowledge">Add Knowledge</a>
            </app-empty-state>
          </div>
        } @else {
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">Registered Knowledge Bases</h2>
              <a class="btn btn-ghost btn-sm" routerLink="/trainer/knowledge-bases">View all →</a>
            </div>
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Current Version</th>
                    <th>Components</th>
                    <th>Relationships</th>
                    <th>Rules</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of rows(); track row.summary.id) {
                    <tr>
                      <td>
                        <div class="font-semibold">{{ row.summary.name || row.summary.id }}</div>
                        <div class="text-small text-muted mono">{{ row.summary.id }}</div>
                      </td>
                      <td><span class="code-chip">v{{ row.summary.currentVersion }}</span></td>
                      <td>{{ row.components }}</td>
                      <td>{{ row.relationships }}</td>
                      <td>{{ row.rules }}</td>
                      <td>
                        <app-status-badge
                          [label]="row.summary.verified ? 'Verified' : 'Unverified'"
                          [tone]="row.summary.verified ? 'success' : 'warning'"
                        ></app-status-badge>
                      </td>
                      <td>
                        <div class="table-actions">
                          <a
                            class="btn btn-secondary btn-sm"
                            routerLink="/trainer/knowledge-explorer"
                            [queryParams]="{ kb: row.summary.id }"
                          >
                            Open
                          </a>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class TrainerDashboardComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<KbOverviewRow[]>([]);

  protected readonly totalComponents = computed(() =>
    this.rows().reduce((sum, r) => sum + r.components, 0),
  );
  protected readonly totalRelationships = computed(() =>
    this.rows().reduce((sum, r) => sum + r.relationships, 0),
  );
  protected readonly totalRules = computed(() =>
    this.rows().reduce((sum, r) => sum + r.rules, 0),
  );

  ngOnInit(): void {
    this.kbService.listAll().subscribe({
      next: (summaries) => {
        if (summaries.length === 0) {
          this.rows.set([]);
          this.loading.set(false);
          return;
        }
        forkJoin(
          summaries.map((summary) =>
            this.kbService.getById(summary.id).pipe(
              map((def: KnowledgeBaseDefinition): KbOverviewRow => ({
                summary,
                components: def.components?.length ?? 0,
                relationships: def.relationships?.length ?? 0,
                rules: def.rules?.length ?? 0,
              })),
              catchError(() =>
                of<KbOverviewRow>({ summary, components: 0, relationships: 0, rules: 0 }),
              ),
            ),
          ),
        ).subscribe({
          next: (rows) => {
            this.rows.set(rows);
            this.loading.set(false);
          },
        });
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load knowledge bases.');
        this.loading.set(false);
      },
    });
  }
}
