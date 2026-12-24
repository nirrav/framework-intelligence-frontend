import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, exhaustMap, finalize, switchMap } from 'rxjs/operators';
import {
  IncidentImportSummary,
  IncidentReindexSummary,
  IncidentSearchParams,
  IncidentStatus,
  IncidentSyncSummary,
  IncidentUploadRecord,
  IncidentValidationReport,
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
            Validate, upload, publish, archive, version, and manage centralized incident records.
          </p>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="syncingDebugSim()"
            (click)="syncFromDebugSim()"
          >
            {{ syncingDebugSim() ? 'Syncing...' : 'Sync DebugSim' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="reindexing()"
            (click)="rebuildSearchIndex()"
          >
            {{ reindexing() ? 'Reindexing...' : 'Rebuild Index' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="importingConfig()"
            (click)="importFromConfig()"
          >
            {{ importingConfig() ? 'Importing...' : 'Import from Configuration' }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            (click)="uploadOpen.set(true)"
          >
            + Upload Incident JSON
          </button>
        </div>
      </div>

      @if (importSummary(); as sum) {
        <div class="alert alert-info" role="status">
          <div>
            <strong>Configuration import complete:</strong>
            Discovered {{ sum.filesDiscovered }} · Imported {{ sum.successfullyImported }} ·
            Already imported {{ sum.alreadyImported }} · Duplicates {{ sum.duplicateFiles }} ·
            Failures {{ sum.validationFailures + sum.failedImports }}
          </div>
        </div>
      }

      @if (syncSummary(); as sync) {
        <div class="alert alert-info" role="status">
          <div>
            <strong>DebugSim sync complete:</strong>
            Scanned {{ sync.scenariosScanned }} · Imported {{ sync.imported }} ·
            Updated {{ sync.updated }} · Already in sync {{ sync.alreadyInSync }} ·
            Failed {{ sync.failed }}
          </div>
        </div>
      }

      @if (reindexSummary(); as idx) {
        <div class="alert alert-success" role="status">
          <div>
            <strong>Search index rebuilt:</strong>
            Reindexed {{ idx.reindexed }} of {{ idx.totalIncidents }} incident(s) using {{ idx.searchEngine }}.
          </div>
        </div>
      }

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
          [attr.aria-selected]="activeTab() === 'uploads'"
          [class.active]="activeTab() === 'uploads'"
          (click)="openUploadsTab()"
        >
          Upload History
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
                  message="Upload a validated incident JSON file or import from configuration."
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
            @if (loadingUploads()) {
              <div style="padding: 20px">
                <app-loading-state message="Loading upload history..."></app-loading-state>
              </div>
            } @else if (uploads().length === 0) {
              <div style="padding: 20px">
                <app-empty-state
                  title="No uploads recorded"
                  message="Validation and upload operations will appear in this audit list."
                ></app-empty-state>
              </div>
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>File</th>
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

    <!-- Upload & Validate Modal -->
    @if (uploadOpen()) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="closeUpload()">
        <div class="modal-panel modal-panel-lg" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="card-title">Upload Incident JSON</h2>
              <p class="card-subtitle">Validate against backend schema rules before importing.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" (click)="closeUpload()" aria-label="Close">×</button>
          </div>
          <div class="modal-body flex-col gap-3">
            <div class="form-field">
              <label class="form-label" for="incidentFileInput">Select JSON file</label>
              <input
                id="incidentFileInput"
                type="file"
                accept=".json,application/json"
                class="input"
                (change)="onFileSelected($event)"
              />
            </div>

            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="incidentFilename">Filename</label>
                <input
                  id="incidentFilename"
                  type="text"
                  class="input mono"
                  [(ngModel)]="uploadFilename"
                  placeholder="incident.json"
                />
              </div>
              <div class="form-field">
                <label class="form-label" for="incidentChangeNote">Change note (optional)</label>
                <input
                  id="incidentChangeNote"
                  type="text"
                  class="input"
                  [(ngModel)]="changeNote"
                  placeholder="Initial import or version summary"
                />
              </div>
            </div>

            <label class="flex items-center gap-2 text-small">
              <input type="checkbox" [(ngModel)]="allowUpdate" />
              <span>Allow updating an existing incident with the same ID (creates new version)</span>
            </label>

            <div class="form-field">
              <label class="form-label" for="incidentJsonText">JSON Content</label>
              <textarea
                id="incidentJsonText"
                class="textarea code-editor"
                style="min-height: 200px"
                [(ngModel)]="uploadJsonText"
                (ngModelChange)="onJsonTextChanged()"
                placeholder="Select a file above or paste incident JSON..."
              ></textarea>
            </div>

            @if (uploadError()) {
              <div class="alert alert-danger" role="alert">{{ uploadError() }}</div>
            }

            @if (validationReport(); as report) {
              @if (report.valid) {
                <div class="alert alert-success" role="status">
                  <div>
                    <strong>Valid {{ report.detectedFormat }}:</strong>
                    {{ report.title || report.incidentId }}
                    @if (report.technology) { · {{ report.technology }} }
                    @if (report.duplicateId) { · <em>Existing ID detected (enable Allow Update to overwrite)</em> }
                    @if (report.warnings.length > 0) {
                      <ul class="diag-list">
                        @for (w of report.warnings; track $index) {
                          <li>Warning: {{ w }}</li>
                        }
                      </ul>
                    }
                  </div>
                </div>
              } @else {
                <div class="alert alert-danger" role="alert">
                  <div>
                    <strong>Validation failed ({{ report.errors.length }} error(s)):</strong>
                    <ul class="diag-list">
                      @for (e of report.errors; track $index) {
                        <li>{{ e }}</li>
                      }
                    </ul>
                  </div>
                </div>
              }
            }
          </div>
          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="validating() || uploading() || !uploadJsonText.trim()"
              (click)="validateNow()"
            >
              {{ validating() ? 'Validating...' : 'Validate JSON' }}
            </button>
            <button type="button" class="btn btn-ghost" (click)="closeUpload()">Cancel</button>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="!canImport()"
              (click)="triggerUpload()"
            >
              {{ uploading() ? 'Uploading...' : 'Import Incident' }}
            </button>
          </div>
        </div>
      </div>
    }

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

  protected readonly activeTab = signal<'list' | 'uploads'>('list');
  protected readonly loading = signal(true);
  protected readonly loadingUploads = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly response = signal<SearchResponse | null>(null);
  protected readonly uploads = signal<IncidentUploadRecord[]>([]);
  protected readonly importSummary = signal<IncidentImportSummary | null>(null);
  protected readonly importingConfig = signal(false);
  protected readonly syncSummary = signal<IncidentSyncSummary | null>(null);
  protected readonly syncingDebugSim = signal(false);
  protected readonly reindexSummary = signal<IncidentReindexSummary | null>(null);
  protected readonly reindexing = signal(false);

  protected query = '';
  protected technology = '';
  protected category = '';
  protected difficulty = '';

  // Upload modal
  protected readonly uploadOpen = signal(false);
  protected uploadFilename = 'incident.json';
  protected uploadJsonText = '';
  protected changeNote = '';
  protected allowUpdate = false;
  protected selectedFile: File | null = null;
  protected readonly validating = signal(false);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly validationReport = signal<IncidentValidationReport | null>(null);

  protected readonly deleteTarget = signal<SearchResultItem | null>(null);
  protected readonly deleting = signal(false);

  protected readonly totalPages = computed(() => {
    const r = this.response();
    if (!r || r.size <= 0) return 1;
    return Math.max(1, Math.ceil(r.totalHits / r.size));
  });

  private readonly search$ = new Subject<IncidentSearchParams>();
  private readonly upload$ = new Subject<void>();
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
                this.errorMessage.set(err?.message ?? 'Unable to load incidents.');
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

    this.subs.add(
      this.upload$
        .pipe(
          exhaustMap(() => {
            this.uploading.set(true);
            this.uploadError.set(null);
            const req$ = this.selectedFile
              ? this.incidentApi.uploadFile(this.selectedFile, {
                  allowUpdate: this.allowUpdate,
                  changeNote: this.changeNote,
                })
              : this.incidentApi.uploadJson({
                  filename: this.uploadFilename || 'incident.json',
                  jsonContent: this.uploadJsonText,
                  allowUpdate: this.allowUpdate,
                  changeNote: this.changeNote || undefined,
                });
            return req$.pipe(finalize(() => this.uploading.set(false)));
          }),
        )
        .subscribe({
          next: (res) => {
            const status = res.incident?.status ?? 'DRAFT';
            const detail =
              status === 'DRAFT'
                ? `${res.message} Saved to database; publish it to make it visible to developers.`
                : res.message;
            this.notifications.success('Incident persisted', detail);
            this.closeUpload();
            this.runSearch(0);
          },
          error: (err) => {
            const details = Array.isArray(err?.details) ? err.details.join(' ') : '';
            this.uploadError.set(details || err?.error?.message || err?.message || 'Upload failed.');
          },
        }),
    );

    this.runSearch(0);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected canImport(): boolean {
    const rep = this.validationReport();
    if (!rep || !rep.valid || this.uploading() || this.validating()) return false;
    if (rep.duplicateId && !this.allowUpdate) return false;
    return true;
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

  protected onJsonTextChanged(): void {
    // Discard the stale File reference if the trainer edits JSON content in the textarea
    this.selectedFile = null;
    this.validationReport.set(null);
  }

  protected clearFilters(): void {
    this.query = '';
    this.technology = '';
    this.category = '';
    this.difficulty = '';
    this.runSearch(0);
  }

  protected openUploadsTab(): void {
    this.activeTab.set('uploads');
    this.loadingUploads.set(true);
    this.incidentApi.getUploadHistory(50).subscribe({
      next: (list) => {
        this.uploads.set(list);
        this.loadingUploads.set(false);
      },
      error: (err) => {
        this.loadingUploads.set(false);
        this.notifications.error('Failed to load uploads', err?.message ?? 'Try again.');
      },
    });
  }

  protected async onFileSelected(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    if (!file) return;
    this.selectedFile = file;
    this.uploadFilename = file.name;
    this.uploadJsonText = await file.text();
    this.validationReport.set(null);
    this.uploadError.set(null);
    this.validateNow();
  }

  protected validateNow(): void {
    if (!this.uploadJsonText.trim() || this.validating()) return;
    this.validating.set(true);
    this.uploadError.set(null);
    const req$ = this.selectedFile
      ? this.incidentApi.validateFile(this.selectedFile)
      : this.incidentApi.validateJson({
          filename: this.uploadFilename || 'incident.json',
          jsonContent: this.uploadJsonText,
        });
    req$.pipe(finalize(() => this.validating.set(false))).subscribe({
      next: (report) => this.validationReport.set(report),
      error: (err) => {
        this.validationReport.set(null);
        const details = Array.isArray(err?.details) ? err.details.join(' ') : '';
        this.uploadError.set(details || err?.message || 'Validation failed.');
      },
    });
  }

  protected triggerUpload(): void {
    if (!this.canImport()) return;
    this.upload$.next();
  }

  protected closeUpload(): void {
    this.uploadOpen.set(false);
    this.selectedFile = null;
    this.uploadFilename = 'incident.json';
    this.uploadJsonText = '';
    this.changeNote = '';
    this.allowUpdate = false;
    this.validationReport.set(null);
    this.uploadError.set(null);
  }

  protected importFromConfig(): void {
    if (this.importingConfig()) return;
    this.importingConfig.set(true);
    this.incidentApi
      .importConfiguration(true)
      .pipe(finalize(() => this.importingConfig.set(false)))
      .subscribe({
        next: (summary) => {
          this.importSummary.set(summary);
          this.notifications.success(
            'Configuration imported',
            `Imported ${summary.successfullyImported} new incident(s).`,
          );
          this.runSearch(0);
        },
        error: (err) => {
          this.notifications.error('Import failed', err?.message ?? 'Unable to import configuration.');
        },
      });
  }

  protected syncFromDebugSim(): void {
    if (this.syncingDebugSim()) return;
    this.syncingDebugSim.set(true);
    this.incidentApi
      .syncDebugSim()
      .pipe(finalize(() => this.syncingDebugSim.set(false)))
      .subscribe({
        next: (summary) => {
          this.syncSummary.set(summary);
          this.notifications.success(
            'DebugSim sync complete',
            `Imported ${summary.imported}, updated ${summary.updated}, already in sync ${summary.alreadyInSync}.`,
          );
          this.runSearch(0);
        },
        error: (err) => {
          this.notifications.error('Sync failed', err?.message ?? 'Unable to sync DebugSim scenarios.');
        },
      });
  }

  protected rebuildSearchIndex(): void {
    if (this.reindexing()) return;
    this.reindexing.set(true);
    this.incidentApi
      .reindexSearch()
      .pipe(finalize(() => this.reindexing.set(false)))
      .subscribe({
        next: (summary) => {
          this.reindexSummary.set(summary);
          this.notifications.success(
            'Search index rebuilt',
            `Reindexed ${summary.reindexed} incident(s).`,
          );
          this.runSearch(this.response()?.page ?? 0);
        },
        error: (err) => {
          this.notifications.error('Reindex failed', err?.message ?? 'Unable to rebuild search index.');
        },
      });
  }

  protected publish(id: string): void {
    this.incidentApi.publish(id).subscribe({
      next: () => {
        this.notifications.success('Incident published', `${id} is now visible to developers.`);
        this.runSearch(this.response()?.page ?? 0);
      },
      error: (err) => this.notifications.error('Publish failed', err?.message ?? 'Transition rejected.'),
    });
  }

  protected unpublish(id: string): void {
    this.incidentApi.unpublish(id).subscribe({
      next: () => {
        this.notifications.success('Incident unpublished', `${id} removed from developer search.`);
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
