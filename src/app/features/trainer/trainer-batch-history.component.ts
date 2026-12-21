import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, forkJoin, interval, of, switchMap } from 'rxjs';
import {
  BatchStatus,
  ImportBatch,
  ImportBatchDiagnostic,
  OneClickImportResponse,
  isTerminalBatchStatus,
} from '../../core/models/xml-knowledge.models';
import { XmlKnowledgeBatchService } from '../../core/services/xml-knowledge-batch.service';
import {
  describeApiError,
  formatDateTime,
  formatDuration,
} from '../../core/utils/format.util';
import { BatchStatusBadgeComponent } from '../../shared/components/batch-status-badge.component';
import { DiagnosticsTableComponent } from '../../shared/components/diagnostics-table.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { XmlOneClickImportComponent } from './xml-one-click-import.component';

@Component({
  selector: 'app-trainer-batch-history',
  imports: [
    FormsModule,
    RouterLink,
    BatchStatusBadgeComponent,
    DiagnosticsTableComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    XmlOneClickImportComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">XML Batch Imports</h1>
          <p class="page-subtitle">
            Upload an XML knowledge file in one click and review past batch imports and diagnostics.
          </p>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="loading()"
            (click)="loadBatches()"
          >
            Refresh History
          </button>
          <a class="btn btn-secondary" routerLink="/trainer/knowledge-bases">
            View Knowledge Bases
          </a>
        </div>
      </div>

      <!-- One-Click XML Import -->
      <app-xml-one-click-import
        (importFinished)="onImportFinished($event)"
      ></app-xml-one-click-import>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Batch History ({{ filteredBatches().length }})</h2>
          <div class="flex gap-2 wrap items-center">
            <select
              class="select"
              style="width: 190px"
              aria-label="Filter by status"
              [ngModel]="statusFilter()"
              (ngModelChange)="statusFilter.set($event)"
            >
              <option value="ALL">All statuses</option>
              @for (status of allStatuses; track status) {
                <option [value]="status">{{ status }}</option>
              }
            </select>
            <input
              type="search"
              class="input"
              style="width: 240px"
              placeholder="Search batch, file, KB..."
              aria-label="Search batches"
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
            />
          </div>
        </div>

        @if (loading()) {
          <app-loading-state message="Loading XML import batches..."></app-loading-state>
        } @else if (batches().length === 0) {
          <app-empty-state
            icon="⇅"
            title="No XML batch imports found"
            message="Select an XML file above and click UPLOAD & IMPORT to create your first batch."
          ></app-empty-state>
        } @else if (filteredBatches().length === 0) {
          <app-empty-state
            icon="⌕"
            title="No matching batches"
            message="No import batches match the selected status or search filter."
          ></app-empty-state>
        } @else {
          <div class="card-body-flush table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Filename</th>
                  <th>Knowledge Base ID</th>
                  <th>Uploaded</th>
                  <th>Completed</th>
                  <th>Status</th>
                  <th>Imported</th>
                  <th>Errors</th>
                  <th>Warnings</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (batch of filteredBatches(); track batch.id) {
                  <tr>
                    <td>
                      <div class="font-medium">{{ batch.sourceFilename }}</div>
                      <div class="text-small text-muted mono">{{ batch.id }}</div>
                    </td>
                    <td class="mono text-small">{{ batch.knowledgeBaseId || '—' }}</td>
                    <td class="text-small text-muted">{{ formatDateTime(batch.uploadedAt) }}</td>
                    <td class="text-small text-muted">{{ formatDateTime(batch.completedAt) }}</td>
                    <td>
                      <app-batch-status-badge [status]="batch.status"></app-batch-status-badge>
                    </td>
                    <td>{{ batch.recordsImported }}</td>
                    <td [class.text-danger]="batch.errorCount > 0">{{ batch.errorCount }}</td>
                    <td [class.text-warning]="batch.warningCount > 0">{{ batch.warningCount }}</td>
                    <td>
                      <div class="table-actions">
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="viewDetails(batch.id)"
                        >
                          View Details
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>

    @if (selectedBatchId()) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="closeDetails()">
        <div class="modal-panel modal-panel-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="card-title">Batch Details</h2>
              <p class="card-subtitle mono">{{ selectedBatchId() }}</p>
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              aria-label="Close batch details"
              (click)="closeDetails()"
            >
              ×
            </button>
          </div>

          <div class="modal-body">
            @if (detailLoading()) {
              <app-loading-state message="Loading batch details and diagnostics..." [compact]="true"></app-loading-state>
            } @else {
              @if (detailError()) {
                <div class="alert alert-danger mb-3" role="alert">{{ detailError() }}</div>
              }

              @if (selectedBatch(); as batch) {
                <div class="flex items-center justify-between wrap gap-2 mb-3">
                  <app-batch-status-badge [status]="batch.status"></app-batch-status-badge>
                  @if (pollingDetail()) {
                    <span class="text-small text-muted flex items-center gap-2">
                      <span class="spinner"></span>
                      Refreshing automatically...
                    </span>
                  }
                </div>

                @if (batch.summaryMessage) {
                  <div
                    class="alert mb-3"
                    [class.alert-success]="batch.status === 'COMPLETED' || batch.status === 'READY'"
                    [class.alert-danger]="batch.status === 'FAILED' || batch.status === 'VALIDATION_FAILED'"
                    [class.alert-info]="batch.status === 'UPLOADED' || batch.status === 'VALIDATING' || batch.status === 'PROCESSING'"
                  >
                    {{ batch.summaryMessage }}
                  </div>
                }

                <dl class="detail-list">
                  <dt>Filename</dt>
                  <dd>{{ batch.sourceFilename }}</dd>
                  <dt>Knowledge Base ID</dt>
                  <dd class="mono text-small">{{ batch.knowledgeBaseId || '—' }}</dd>
                  <dt>Resulting Version</dt>
                  <dd>
                    @if (batch.resultingVersion) {
                      <span class="code-chip">v{{ batch.resultingVersion }}</span>
                    } @else {
                      —
                    }
                  </dd>
                  <dt>Records Discovered</dt>
                  <dd>{{ batch.recordsDiscovered }}</dd>
                  <dt>Records Imported</dt>
                  <dd>{{ batch.recordsImported }}</dd>
                  <dt>Records Skipped</dt>
                  <dd>{{ batch.recordsSkipped }}</dd>
                  <dt>Errors / Warnings</dt>
                  <dd>{{ batch.errorCount }} / {{ batch.warningCount }}</dd>
                  <dt>Uploaded By</dt>
                  <dd>{{ batch.uploadedBy || '—' }}</dd>
                  <dt>Uploaded At</dt>
                  <dd>{{ formatDateTime(batch.uploadedAt) }}</dd>
                  <dt>Completed At</dt>
                  <dd>{{ formatDateTime(batch.completedAt) }}</dd>
                  <dt>Duration</dt>
                  <dd>{{ formatDuration(batch.startedAt, batch.completedAt) }}</dd>
                </dl>

                <div class="mt-4">
                  <h3 class="card-title mb-2">Diagnostics ({{ selectedDiagnostics().length }})</h3>
                  <app-diagnostics-table
                    [diagnostics]="selectedDiagnostics()"
                    emptyMessage="No diagnostics recorded for this batch."
                  ></app-diagnostics-table>
                </div>
              }
            }
          </div>

          <div class="modal-footer">
            @if (selectedBatch(); as batch) {
              @if (batch.status === 'COMPLETED' && batch.knowledgeBaseId) {
                <a
                  class="btn btn-primary"
                  routerLink="/trainer/knowledge-explorer"
                  [queryParams]="{ kb: batch.knowledgeBaseId, version: batch.resultingVersion || null }"
                  (click)="closeDetails()"
                >
                  Explore Imported Knowledge
                </a>
              }
            }
            <button type="button" class="btn btn-secondary" (click)="closeDetails()">Close</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mb-2 { margin-bottom: 8px; }
    .mb-3 { margin-bottom: 12px; }
    .text-danger { color: var(--fie-danger-text); font-weight: 600; }
    .text-warning { color: var(--fie-warning-text); font-weight: 600; }
  `,
})
export class TrainerBatchHistoryComponent implements OnInit {
  private readonly batchService = inject(XmlKnowledgeBatchService);
  private readonly destroyRef = inject(DestroyRef);

  private pollingSub: Subscription | null = null;

  protected readonly allStatuses: readonly BatchStatus[] = [
    'UPLOADED',
    'VALIDATING',
    'VALIDATION_FAILED',
    'READY',
    'PROCESSING',
    'COMPLETED',
    'FAILED',
  ];

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly batches = signal<ImportBatch[]>([]);
  protected readonly statusFilter = signal<string>('ALL');
  protected readonly searchTerm = signal('');

  protected readonly selectedBatchId = signal<string | null>(null);
  protected readonly selectedBatch = signal<ImportBatch | null>(null);
  protected readonly selectedDiagnostics = signal<ImportBatchDiagnostic[]>([]);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal<string | null>(null);
  protected readonly pollingDetail = signal(false);

  protected readonly filteredBatches = computed(() => {
    const status = this.statusFilter();
    const q = this.searchTerm().trim().toLowerCase();
    return this.batches().filter((b) => {
      if (status !== 'ALL' && b.status !== status) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.sourceFilename.toLowerCase().includes(q) ||
        (b.knowledgeBaseId ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatDuration = formatDuration;

  ngOnInit(): void {
    this.loadBatches();
    this.destroyRef.onDestroy(() => this.stopPolling());
  }

  protected onImportFinished(_result: OneClickImportResponse | null): void {
    this.loadBatches();
  }

  protected loadBatches(): void {
    this.loading.set(true);
    this.error.set(null);
    this.batchService.listBatches().subscribe({
      next: (list) => {
        this.batches.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(describeApiError(err, 'Could not load XML import batches.'));
        this.loading.set(false);
      },
    });
  }

  protected viewDetails(batchId: string): void {
    this.stopPolling();
    this.selectedBatchId.set(batchId);
    this.selectedBatch.set(null);
    this.selectedDiagnostics.set([]);
    this.detailError.set(null);
    this.detailLoading.set(true);

    forkJoin({
      batch: this.batchService.getBatch(batchId),
      diagnostics: this.batchService.getDiagnostics(batchId).pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ batch, diagnostics }) => {
        this.selectedBatch.set(batch);
        this.selectedDiagnostics.set(diagnostics);
        this.detailLoading.set(false);
        if (!isTerminalBatchStatus(batch.status)) {
          this.startDetailPolling(batchId);
        }
      },
      error: (err: unknown) => {
        this.detailError.set(describeApiError(err, 'Could not load batch details.'));
        this.detailLoading.set(false);
      },
    });
  }

  protected closeDetails(): void {
    this.stopPolling();
    this.selectedBatchId.set(null);
    this.selectedBatch.set(null);
    this.selectedDiagnostics.set([]);
    this.detailError.set(null);
  }

  private startDetailPolling(batchId: string): void {
    this.stopPolling();
    this.pollingDetail.set(true);
    this.pollingSub = interval(3000)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(() =>
          forkJoin({
            batch: this.batchService.getBatch(batchId),
            diagnostics: this.batchService.getDiagnostics(batchId).pipe(catchError(() => of([]))),
          }),
        ),
      )
      .subscribe({
        next: ({ batch, diagnostics }) => {
          this.selectedBatch.set(batch);
          this.selectedDiagnostics.set(diagnostics);
          if (isTerminalBatchStatus(batch.status)) {
            this.stopPolling();
            this.loadBatches();
          }
        },
        error: () => {
          this.stopPolling();
        },
      });
  }

  private stopPolling(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
    this.pollingDetail.set(false);
  }
}
