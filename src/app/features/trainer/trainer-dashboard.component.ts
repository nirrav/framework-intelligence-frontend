import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  IncidentStatus,
  IncidentUploadRecord,
  SearchResultItem,
} from '../../core/models/incident-platform.models';
import { TrainerIncidentApiService } from '../../core/services/trainer-incident-api.service';
import { describeApiError, formatDateTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-dashboard',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Trainer Dashboard</h1>
          <p class="page-subtitle">
            Overview of centralized incident records, recent uploads, and DebugSim authoring.
          </p>
        </div>
        <div class="header-actions">
          <a class="btn btn-secondary" routerLink="/debugsim/trainer">DebugSim Manager</a>
          <a class="btn btn-primary" routerLink="/trainer/incidents">Manage Incidents</a>
        </div>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="card">
          <app-loading-state message="Loading incident platform overview..."></app-loading-state>
        </div>
      } @else {
        <section class="stats-grid" aria-label="Incident platform metrics">
          <div class="stat-card">
            <span class="stat-label">Total Incidents</span>
            <span class="stat-value">{{ totalIncidents() }}</span>
            <span class="stat-meta">Central incident repository</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Published</span>
            <span class="stat-value">{{ publishedCount() }}</span>
            <span class="stat-meta">Visible in Developer Explorer</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Draft / Unpublished</span>
            <span class="stat-value">{{ draftOrUnpublishedCount() }}</span>
            <span class="stat-meta">Awaiting review or publication</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Recent Uploads</span>
            <span class="stat-value">{{ uploads().length }}</span>
            @if (failedUploadsCount() > 0) {
              <span class="stat-meta">{{ failedUploadsCount() }} with errors</span>
            } @else {
              <span class="stat-meta">Recorded audit entries</span>
            }
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Incidents</h2>
            <a class="btn btn-ghost btn-sm" routerLink="/trainer/incidents">
              Manage Incidents →
            </a>
          </div>
          @if (incidentsError()) {
            <div class="card-body">
              <div class="alert alert-danger" role="alert">{{ incidentsError() }}</div>
            </div>
          } @else if (recentIncidents().length === 0) {
            <app-empty-state
              icon="▤"
              title="No incidents yet"
              message="Upload a validated incident JSON file or import incidents from configuration."
            >
              <a class="btn btn-primary" routerLink="/trainer/incidents">
                Go to Incident Management
              </a>
            </app-empty-state>
          } @else {
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Technology</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (inc of recentIncidents(); track inc.incidentId) {
                    <tr>
                      <td>
                        <div class="font-semibold">{{ inc.title }}</div>
                        <div class="text-small text-muted mono">{{ inc.incidentId }}</div>
                      </td>
                      <td>
                        <app-status-badge [label]="inc.technology" tone="info"></app-status-badge>
                      </td>
                      <td class="text-small">{{ inc.category || '—' }}</td>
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
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Upload Activity</h2>
            <a class="btn btn-ghost btn-sm" routerLink="/trainer/incidents">
              Open Incident Management →
            </a>
          </div>
          @if (uploadsError()) {
            <div class="card-body">
              <div class="alert alert-danger" role="alert">{{ uploadsError() }}</div>
            </div>
          } @else if (recentUploads().length === 0) {
            <app-empty-state
              icon="⇅"
              title="No ingestion activity yet"
              message="Scenarios imported or updated in DebugSim automatically populate the centralized incident knowledge base here."
            >
              <a class="btn btn-secondary" routerLink="/debugsim/trainer">
                Manage DebugSim Scenarios
              </a>
            </app-empty-state>
          } @else {
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Filename</th>
                    <th>Incident ID</th>
                    <th>Outcome</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  @for (upload of recentUploads(); track upload.id) {
                    <tr>
                      <td class="text-small text-muted">{{ formatDateTime(upload.createdAt) }}</td>
                      <td class="font-medium mono text-small">{{ upload.originalFilename || '—' }}</td>
                      <td class="mono text-small">{{ upload.incidentId || '—' }}</td>
                      <td>
                        <app-status-badge
                          [label]="upload.outcome"
                          [tone]="outcomeTone(upload.outcome)"
                        ></app-status-badge>
                      </td>
                      <td class="text-small text-secondary">{{ upload.message }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class TrainerDashboardComponent implements OnInit {
  private readonly incidentApi = inject(TrainerIncidentApiService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly incidentsError = signal<string | null>(null);
  protected readonly uploadsError = signal<string | null>(null);

  protected readonly totalIncidents = signal(0);
  protected readonly incidents = signal<SearchResultItem[]>([]);
  protected readonly uploads = signal<IncidentUploadRecord[]>([]);

  protected readonly publishedCount = computed(
    () => this.incidents().filter((inc) => inc.status === 'PUBLISHED').length,
  );
  protected readonly draftOrUnpublishedCount = computed(
    () =>
      this.incidents().filter((inc) => inc.status === 'DRAFT' || inc.status === 'UNPUBLISHED')
        .length,
  );
  protected readonly failedUploadsCount = computed(
    () =>
      this.uploads().filter(
        (u) => u.outcome === 'FAILED' || u.outcome === 'VALIDATION_FAILED',
      ).length,
  );

  protected readonly recentIncidents = computed(() => this.incidents().slice(0, 6));
  protected readonly recentUploads = computed(() => this.uploads().slice(0, 5));

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    forkJoin({
      incidents: this.incidentApi.listIncidents({ page: 0, size: 100, sortBy: 'updated' }).pipe(
        catchError((err: unknown) => {
          this.incidentsError.set(describeApiError(err, 'Could not load incidents.'));
          return of(null);
        }),
      ),
      uploads: this.incidentApi.getUploadHistory(20).pipe(
        catchError((err: unknown) => {
          this.uploadsError.set(describeApiError(err, 'Could not load upload activity.'));
          return of<IncidentUploadRecord[]>([]);
        }),
      ),
    }).subscribe({
      next: ({ incidents, uploads }) => {
        if (incidents) {
          this.totalIncidents.set(incidents.totalHits);
          this.incidents.set(incidents.results ?? []);
        }
        this.uploads.set(uploads);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(describeApiError(err, 'Could not load dashboard data.'));
        this.loading.set(false);
      },
    });
  }

  protected statusTone(status: IncidentStatus): BadgeTone {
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

  protected outcomeTone(outcome: string): BadgeTone {
    if (outcome === 'IMPORTED' || outcome === 'UPDATED') {
      return 'success';
    }
    if (outcome === 'FAILED' || outcome === 'VALIDATION_FAILED') {
      return 'danger';
    }
    return 'warning';
  }
}
