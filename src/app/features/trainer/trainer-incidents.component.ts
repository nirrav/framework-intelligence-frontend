import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, finalize, switchMap } from 'rxjs/operators';
import {
  IncidentSearchParams,
  IncidentStatus,
  IncidentUploadRecord,
  SearchResponse,
  SearchResultItem,
} from '../../core/models/incident-platform.models';
import { NotificationService } from '../../core/services/notification.service';
import { TrainerIncidentApiService } from '../../core/services/trainer-incident-api.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-incidents',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Incident Management</h1>
          <p class="page-subtitle">
            Browse and manage the centralized knowledge generated automatically from trainer-created DebugSim scenarios. Published incidents are shared with the Developer and Learner mentors.
          </p>
        </div>
        <div class="header-actions">
          <a class="btn btn-primary" routerLink="/debugsim/trainer">
            Manage DebugSim Scenarios
          </a>
        </div>
      </div>

      <div class="tabs" role="tablist" aria-label="Incident management sections">
        <button
          type="button"
          class="tab-btn"
          role="tab"
          [attr.aria-selected]="activeTab() === 'list'"
          [class.active]="activeTab() === 'list'"
          (click)="activeTab.set('list')"
        >
          Incidents
          @if (response()) {
            <span class="tab-count">{{ response()!.totalHits }}</span>
          }
        </button>
        <button
          type="button"
          class="tab-btn"
          role="tab"
          [attr.aria-selected]="activeTab() === 'history'"
          [class.active]="activeTab() === 'history'"
          (click)="openHistoryTab()"
        >
          Ingestion History
        </button>
      </div>

      @if (activeTab() === 'list') {
        <section class="card">
          <div class="card-body">
            <form class="flex wrap gap-2 items-center" (ngSubmit)="runSearch(0)">
              <input
                type="search"
                class="input"
                style="flex: 1; min-width: 220px"
                name="q"
                placeholder="Search title, ID, error, or concept..."
                aria-label="Search incidents"
                [(ngModel)]="query"
              />
              <input
                type="text"
                class="input"
                style="width: 155px"
                name="technology"
                placeholder="Technology"
                aria-label="Filter by technology"
                [(ngModel)]="technology"
              />
              <input
                type="text"
                class="input"
                style="width: 145px"
                name="category"
                placeholder="Category"
                aria-label="Filter by category"
                [(ngModel)]="category"
              />
              <select
                class="select"
                style="width: 150px"
                name="difficulty"
                aria-label="Filter by difficulty"
                [(ngModel)]="difficulty"
              >
                <option value="">All difficulties</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
                <option value="EXPERT">Expert</option>
              </select>
              <button type="submit" class="btn btn-primary">Filter</button>
              <button type="button" class="btn btn-secondary" (click)="clearFilters()">Clear</button>
            </form>
          </div>
        </section>

        @if (errorMessage()) {
          <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
        }

        <div class="card">
          <div class="card-body-flush">
            @if (loading()) {
              <div style="padding: 20px">
                <app-loading-state message="Loading incidents..."></app-loading-state>
              </div>
            } @else if (!response() || response()!.results.length === 0) {
              <div style="padding: 20px">
                <app-empty-state
                  title="No incidents found"
                  message="Import or publish scenarios in DebugSim Content Manager to populate the centralized incident knowledge base automatically."
                ></app-empty-state>
              </div>
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Incident</th>
                      <th>Technology</th>
                      <th>Category</th>
                      <th>Difficulty</th>
                      <th>Status</th>
                      <th style="text-align: right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (inc of response()!.results; track inc.incidentId) {
                      <tr>
                        <td>
                          <a
                            class="font-semibold"
                            [routerLink]="['/trainer/incidents', inc.incidentId]"
                          >
                            {{ inc.title }}
                          </a>
                          <div class="text-small text-muted mono">{{ inc.incidentId }}</div>
                        </td>
                        <td><app-status-badge [label]="inc.technology" tone="info"></app-status-badge></td>
                        <td class="text-secondary">{{ inc.category || '—' }}</td>
                        <td class="text-secondary">{{ inc.difficulty || '—' }}</td>
                        <td>
                          <app-status-badge
                            [label]="inc.status"
                            [tone]="statusTone(inc.status)"
                            [dot]="true"
                          ></app-status-badge>
                        </td>
                        <td>
                          <div class="table-actions">
                            <a
                              class="btn btn-secondary btn-sm"
                              [routerLink]="['/trainer/incidents', inc.incidentId]"
                            >
                              Manage
                            </a>
                            @if (inc.status === 'PUBLISHED') {
                              <button
                                type="button"
                                class="btn btn-secondary btn-sm"
                                (click)="unpublish(inc.incidentId)"
                              >
                                Unpublish
                              </button>
                            } @else if (inc.status === 'DRAFT' || inc.status === 'UNPUBLISHED') {
                              <button
                                type="button"
                                class="btn btn-success-outline btn-sm"
                                (click)="publish(inc.incidentId)"
                              >
                                Publish
                              </button>
                            }
                            @if (inc.status !== 'ARCHIVED') {
                              <button
                                type="button"
                                class="btn btn-secondary btn-sm"
                                (click)="archive(inc.incidentId)"
                              >
                                Archive
                              </button>
                            }
                            <button
                              type="button"
                              class="btn btn-secondary btn-sm"
                              (click)="exportIncident(inc.incidentId)"
                            >
                              Export
                            </button>
                            <button
                              type="button"
                              class="btn btn-danger-outline btn-sm"
                              (click)="deleteTarget.set(inc)"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="pagination-bar">
                <span class="text-small text-secondary">
                  Page {{ response()!.page + 1 }} of {{ totalPages() }} · {{ response()!.totalHits }} total
                </span>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    [disabled]="response()!.page <= 0"
                    (click)="runSearch(response()!.page - 1)"
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    [disabled]="response()!.page + 1 >= totalPages()"
                    (click)="runSearch(response()!.page + 1)"
                  >
                    Next →
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      } @else {
        <div class="card">
          <div class="card-body-flush">
            @if (loadingHistory()) {
              <div style="padding: 20px">
                <app-loading-state message="Loading ingestion history..."></app-loading-state>
              </div>
            } @else if (uploads().length === 0) {
              <div style="padding: 20px">
                <app-empty-state
                  title="No ingestion records"
                  message="Centralized incident registrations created from DebugSim imports and updates appear here."
                ></app-empty-state>
              </div>
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Source</th>
                      <th>Incident ID</th>
                      <th>Format</th>
                      <th>Outcome</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (u of uploads(); track u.id) {
                      <tr>
                        <td class="text-secondary">{{ formatDateTime(u.createdAt) }}</td>
                        <td class="mono text-small">{{ u.originalFilename || '—' }}</td>
                        <td class="mono text-small">{{ u.incidentId || '—' }}</td>
                        <td>{{ u.sourceFormat || '—' }}</td>
                        <td>
                          <app-status-badge
                            [label]="u.outcome"
                            [tone]="u.outcome === 'IMPORTED' || u.outcome === 'UPDATED' ? 'success' : u.outcome === 'FAILED' || u.outcome === 'VALIDATION_FAILED' ? 'danger' : 'warning'"
                          ></app-status-badge>
                        </td>
                        <td class="text-secondary">
                          {{ u.message }}
                          @if (u.diagnostics && u.diagnostics.length > 0) {
                            <ul class="diag-list">
                              @for (d of u.diagnostics; track $index) {
                                <li>{{ d }}</li>
                              }
                            </ul>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </div>
      }
    </div>

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Delete incident?"
      [message]="'Permanently delete &quot;' + (deleteTarget()?.title ?? '') + '&quot; (' + (deleteTarget()?.incidentId ?? '') + ') and all its versions?'"
      confirmLabel="Delete Incident"
      [destructive]="true"
      [busy]="deleting()"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    ></app-confirm-dialog>
  `,
  styles: `
    .pagination-bar {
      padding: 12px 16px;
      border-top: 1px solid var(--fie-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .diag-list {
      margin: 6px 0 0;
      padding-left: 18px;
      font-size: 12px;
    }
  `,
})
export class TrainerIncidentsComponent implements OnInit, OnDestroy {
  private readonly incidentApi = inject(TrainerIncidentApiService);
  private readonly notifications = inject(NotificationService);
  protected readonly formatDateTime = formatDateTime;

  protected readonly activeTab = signal<'list' | 'history'>('list');
  protected readonly loading = signal(true);
  protected readonly loadingHistory = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly response = signal<SearchResponse | null>(null);
  protected readonly uploads = signal<IncidentUploadRecord[]>([]);

  protected query = '';
  protected technology = '';
  protected category = '';
  protected difficulty = '';

  protected readonly deleteTarget = signal<SearchResultItem | null>(null);
  protected readonly deleting = signal(false);

  protected readonly totalPages = computed(() => {
    const r = this.response();
    if (!r || r.size <= 0) return 1;
    return Math.max(1, Math.ceil(r.totalHits / r.size));
  });

  private readonly search$ = new Subject<IncidentSearchParams>();
  private readonly subs = new Subscription();

  ngOnInit(): void {
    this.subs.add(
      this.search$
        .pipe(
          switchMap((params) => {
            this.loading.set(true);
            this.errorMessage.set(null);
            return this.incidentApi.listIncidents(params).pipe(
              catchError((err) => {
                this.errorMessage.set(
                  err?.error?.message ?? err?.message ?? 'Unable to load incidents.',
                );
                return of(null);
              }),
            );
          }),
        )
        .subscribe((res) => {
          this.response.set(res);
          this.loading.set(false);
        }),
    );

    this.runSearch(0);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected runSearch(page: number): void {
    this.search$.next({
      q: this.query.trim() || undefined,
      technology: this.technology.trim() || undefined,
      category: this.category.trim() || undefined,
      difficulty: this.difficulty || undefined,
      sortBy: this.query.trim() ? 'relevance' : 'updated',
      page: Math.max(0, page),
      size: 20,
    });
  }

  protected clearFilters(): void {
    this.query = '';
    this.technology = '';
    this.category = '';
    this.difficulty = '';
    this.runSearch(0);
  }

  protected openHistoryTab(): void {
    this.activeTab.set('history');
    this.loadingHistory.set(true);
    this.incidentApi.getUploadHistory(50).subscribe({
      next: (list) => {
        this.uploads.set(list);
        this.loadingHistory.set(false);
      },
      error: (err) => {
        this.loadingHistory.set(false);
        this.notifications.error('Failed to load history', err?.message ?? 'Try again.');
      },
    });
  }

  protected publish(id: string): void {
    this.incidentApi.publish(id).subscribe({
      next: () => {
        this.notifications.success('Incident published', `${id} is now visible to Developers and Learner Mentor.`);
        this.runSearch(this.response()?.page ?? 0);
      },
      error: (err) => this.notifications.error('Publish failed', err?.message ?? 'Transition rejected.'),
    });
  }

  protected unpublish(id: string): void {
    this.incidentApi.unpublish(id).subscribe({
      next: () => {
        this.notifications.success('Incident unpublished', `${id} removed from Developer and Learner retrieval.`);
        this.runSearch(this.response()?.page ?? 0);
      },
      error: (err) => this.notifications.error('Unpublish failed', err?.message ?? 'Transition rejected.'),
    });
  }

  protected archive(id: string): void {
    this.incidentApi.archive(id).subscribe({
      next: () => {
        this.notifications.success('Incident archived', `${id} has been archived.`);
        this.runSearch(this.response()?.page ?? 0);
      },
      error: (err) => this.notifications.error('Archive failed', err?.message ?? 'Transition rejected.'),
    });
  }

  protected exportIncident(id: string): void {
    this.incidentApi.exportOriginal(id).subscribe({
      next: (raw) => {
        const blob = new Blob([raw], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${id}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      error: (err) => this.notifications.error('Export failed', err?.message ?? 'Unable to export JSON.'),
    });
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.incidentApi
      .deleteIncident(target.incidentId)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.deleteTarget.set(null);
          this.notifications.success('Incident deleted', `${target.incidentId} removed.`);
          this.runSearch(this.response()?.page ?? 0);
        },
        error: (err) => {
          this.notifications.error('Delete failed', err?.message ?? 'Unable to delete incident.');
        },
      });
  }

  protected statusTone(status: IncidentStatus): 'success' | 'warning' | 'neutral' | 'info' {
    switch (status) {
      case 'PUBLISHED':
        return 'success';
      case 'UNPUBLISHED':
        return 'warning';
      case 'DRAFT':
        return 'info';
      default:
        return 'neutral';
    }
  }
}
