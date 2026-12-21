import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { KnowledgeBaseSummary } from '../../core/models/api.models';
import { ImportBatch } from '../../core/models/xml-knowledge.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { XmlKnowledgeBatchService } from '../../core/services/xml-knowledge-batch.service';
import { describeApiError, formatDateTime } from '../../core/utils/format.util';
import { BatchStatusBadgeComponent } from '../../shared/components/batch-status-badge.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-dashboard',
  imports: [
    RouterLink,
    StatusBadgeComponent,
    BatchStatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Trainer Dashboard</h1>
          <p class="page-subtitle">
            Summary of database-backed knowledge bases and XML batch imports.
          </p>
        </div>
        <a class="btn btn-primary" routerLink="/trainer/knowledge-bases">
          Upload XML Knowledge Base
        </a>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="card">
          <app-loading-state message="Loading knowledge-base overview..."></app-loading-state>
        </div>
      } @else {
        <section class="stats-grid" aria-label="Knowledge base metrics">
          <div class="stat-card">
            <span class="stat-label">Knowledge Bases</span>
            <span class="stat-value">{{ knowledgeBases().length }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Active Versions</span>
            <span class="stat-value">{{ activeVersionsCount() }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Successful Imports</span>
            <span class="stat-value">{{ successfulImportsCount() }}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Failed Imports</span>
            <span class="stat-value">{{ failedImportsCount() }}</span>
            @if (validationFailedCount() > 0) {
              <span class="stat-meta">{{ validationFailedCount() }} validation failed</span>
            }
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Recently Updated Knowledge Bases</h2>
            <a class="btn btn-ghost btn-sm" routerLink="/trainer/knowledge-bases">
              Manage Knowledge Bases →
            </a>
          </div>
          @if (kbError()) {
            <div class="card-body">
              <div class="alert alert-danger" role="alert">{{ kbError() }}</div>
            </div>
          } @else if (recentKnowledgeBases().length === 0) {
            <app-empty-state
              icon="▤"
              title="No knowledge bases yet"
              message="Upload an XML knowledge-base file to validate and import your first version."
            >
              <a class="btn btn-primary" routerLink="/trainer/knowledge-bases">
                Go to Knowledge Bases
              </a>
            </app-empty-state>
          } @else {
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Knowledge Base</th>
                    <th>Domain</th>
                    <th>Active Version</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (kb of recentKnowledgeBases(); track kb.id) {
                    <tr>
                      <td>
                        <div class="font-semibold">{{ kb.name || kb.id }}</div>
                        <div class="text-small text-muted mono">{{ kb.id }}</div>
                      </td>
                      <td class="text-small">{{ kb.domain || '—' }}</td>
                      <td><span class="code-chip">v{{ kb.currentVersion }}</span></td>
                      <td>
                        <app-status-badge
                          [label]="kb.verified ? 'Verified' : 'Unverified'"
                          [tone]="kb.verified ? 'success' : 'warning'"
                        ></app-status-badge>
                      </td>
                      <td class="text-small text-muted">{{ formatDateTime(kb.updatedAt) }}</td>
                      <td>
                        <div class="table-actions">
                          <a
                            class="btn btn-secondary btn-sm"
                            routerLink="/trainer/knowledge-explorer"
                            [queryParams]="{ kb: kb.id, version: kb.currentVersion }"
                          >
                            Explore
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
            <h2 class="card-title">Recent XML Imports</h2>
            <a class="btn btn-ghost btn-sm" routerLink="/trainer/batch-imports">
              View Batch History →
            </a>
          </div>
          @if (batchError()) {
            <div class="card-body">
              <div class="alert alert-danger" role="alert">{{ batchError() }}</div>
            </div>
          } @else if (recentBatches().length === 0) {
            <app-empty-state
              icon="⇅"
              title="No XML imports yet"
              message="Uploaded XML batches and their validation/import results will appear here."
            >
              <a class="btn btn-secondary" routerLink="/trainer/knowledge-bases">
                Upload XML File
              </a>
            </app-empty-state>
          } @else {
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>Filename</th>
                    <th>Knowledge Base</th>
                    <th>Status</th>
                    <th>Discovered</th>
                    <th>Imported</th>
                    <th>Uploaded</th>
                  </tr>
                </thead>
                <tbody>
                  @for (batch of recentBatches(); track batch.id) {
                    <tr>
                      <td class="mono text-small">{{ batch.id }}</td>
                      <td class="font-medium">{{ batch.sourceFilename }}</td>
                      <td class="mono text-small">{{ batch.knowledgeBaseId || '—' }}</td>
                      <td>
                        <app-batch-status-badge [status]="batch.status"></app-batch-status-badge>
                      </td>
                      <td>{{ batch.recordsDiscovered }}</td>
                      <td>{{ batch.recordsImported }}</td>
                      <td class="text-small text-muted">{{ formatDateTime(batch.uploadedAt) }}</td>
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
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly batchService = inject(XmlKnowledgeBatchService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly kbError = signal<string | null>(null);
  protected readonly batchError = signal<string | null>(null);

  protected readonly knowledgeBases = signal<KnowledgeBaseSummary[]>([]);
  protected readonly batches = signal<ImportBatch[]>([]);

  protected readonly activeVersionsCount = computed(
    () => this.knowledgeBases().filter((kb) => kb.currentVersion > 0).length,
  );
  protected readonly successfulImportsCount = computed(
    () => this.batches().filter((b) => b.status === 'COMPLETED').length,
  );
  protected readonly failedImportsCount = computed(
    () => this.batches().filter((b) => b.status === 'FAILED' || b.status === 'VALIDATION_FAILED').length,
  );
  protected readonly validationFailedCount = computed(
    () => this.batches().filter((b) => b.status === 'VALIDATION_FAILED').length,
  );

  protected readonly recentKnowledgeBases = computed(() =>
    [...this.knowledgeBases()]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5),
  );

  protected readonly recentBatches = computed(() =>
    [...this.batches()]
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      .slice(0, 5),
  );

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    forkJoin({
      kbs: this.kbService.listAll().pipe(
        catchError((err: unknown) => {
          this.kbError.set(describeApiError(err, 'Could not load knowledge bases.'));
          return of<KnowledgeBaseSummary[]>([]);
        }),
      ),
      batches: this.batchService.listBatches().pipe(
        catchError((err: unknown) => {
          this.batchError.set(describeApiError(err, 'Could not load XML import batches.'));
          return of<ImportBatch[]>([]);
        }),
      ),
    }).subscribe({
      next: ({ kbs, batches }) => {
        this.knowledgeBases.set(kbs);
        this.batches.set(batches);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(describeApiError(err, 'Could not load dashboard data.'));
        this.loading.set(false);
      },
    });
  }
}
