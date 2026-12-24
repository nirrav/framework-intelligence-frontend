import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import {
  IncidentVersionRecord,
  LearnerCompatibilityResponse,
  TrainerIncidentDetailView,
} from '../../core/models/incident-platform.models';
import { NotificationService } from '../../core/services/notification.service';
import { TrainerIncidentApiService } from '../../core/services/trainer-incident-api.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-incident-detail',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="page">
      <div class="flex items-center justify-between gap-3 wrap">
        <a class="btn btn-secondary btn-sm" routerLink="/trainer/incidents">
          ← Back to Incidents
        </a>
        @if (incident(); as inc) {
          <div class="flex gap-2 wrap">
            @if (inc.status === 'PUBLISHED') {
              <button type="button" class="btn btn-secondary btn-sm" (click)="transition('unpublish')">
                Unpublish
              </button>
            } @else if (inc.status === 'DRAFT' || inc.status === 'UNPUBLISHED') {
              <button type="button" class="btn btn-success-outline btn-sm" (click)="transition('publish')">
                Publish
              </button>
            }
            @if (inc.status !== 'ARCHIVED') {
              <button type="button" class="btn btn-secondary btn-sm" (click)="transition('archive')">
                Archive
              </button>
            }
            <button type="button" class="btn btn-secondary btn-sm" (click)="exportJson()">
              Export Original JSON
            </button>
            <button type="button" class="btn btn-danger-outline btn-sm" (click)="confirmDeleteOpen.set(true)">
              Delete
            </button>
          </div>
        }
      </div>

      @if (loading()) {
        <app-loading-state message="Loading incident record..."></app-loading-state>
      } @else if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      } @else if (incident(); as inc) {
        <section class="card">
          <div class="card-header">
            <div>
              <h1 class="page-title">{{ inc.title }}</h1>
              <p class="card-subtitle mono">{{ inc.id }} · v{{ inc.currentVersion }} · Origin: {{ inc.sourceFormat }} (managed via DebugSim)</p>
            </div>
            <app-status-badge
              [label]="inc.status"
              [tone]="inc.status === 'PUBLISHED' ? 'success' : inc.status === 'DRAFT' ? 'info' : 'warning'"
              [dot]="true"
            ></app-status-badge>
          </div>
          <div class="card-body">
            <dl class="detail-list">
              <dt>Original Filename</dt>
              <dd class="mono">{{ inc.originalFilename || '—' }}</dd>
              <dt>Uploaded By</dt>
              <dd>{{ inc.uploadedBy || '—' }}</dd>
              <dt>Content SHA-256</dt>
              <dd class="mono text-small">{{ inc.contentSha256 }}</dd>
              <dt>Published At</dt>
              <dd>{{ formatDateTime(inc.publishedAt) }}</dd>
              <dt>Last Updated</dt>
              <dd>{{ formatDateTime(inc.updatedAt) }}</dd>
            </dl>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Learner DebugSim Lab Availability</h2>
            @if (learnerStatus(); as ls) {
              <app-status-badge
                [label]="ls.syncedToDebugSim ? ('DebugSim: ' + (ls.debugSimStatus || 'draft')) : (ls.compatible ? 'Compatible' : 'Developer-only')"
                [tone]="ls.debugSimStatus === 'published' ? 'success' : ls.compatible ? 'info' : 'warning'"
              ></app-status-badge>
            }
          </div>
          <div class="card-body">
            @if (learnerStatus(); as ls) {
              @if (ls.compatible) {
                <div class="flex items-center justify-between gap-3 wrap">
                  <p class="text-small text-secondary" style="margin: 0">
                    @if (ls.debugSimStatus === 'published') {
                      This scenario is published in the Learner DebugSim Lab and protected by AntiSpoilerMapper.
                    } @else if (inc.status === 'PUBLISHED') {
                      Schema-compatible with DebugSim. Publish explicitly to expose it to Learners with anti-spoiler protection.
                    } @else {
                      Publish this incident in Incident Management first before exposing it to Learners.
                    }
                  </p>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    [disabled]="publishingLearner() || inc.status !== 'PUBLISHED' || ls.debugSimStatus === 'published'"
                    (click)="publishToLearnerLab()"
                  >
                    {{
                      ls.debugSimStatus === 'published'
                        ? 'Published in Learner Lab'
                        : publishingLearner()
                          ? 'Publishing...'
                          : 'Publish to Learner Lab'
                    }}
                  </button>
                </div>
              } @else {
                <p class="text-small text-secondary" style="margin: 0">
                  Published incidents are immediately available to both Developer tools and the Learner Guided Mentor (with anti-spoiler protection). To convert this into a formal scored DebugSim exercise, supply the required scenario fields:
                </p>
                @if (ls.diagnostics.length > 0) {
                  <ul class="text-small text-muted" style="margin: 8px 0 0; padding-left: 18px">
                    @for (d of ls.diagnostics; track $index) {
                      <li>{{ d }}</li>
                    }
                  </ul>
                }
              }
            } @else {
              <p class="text-small text-muted" style="margin: 0">Checking Learner Lab compatibility...</p>
            }
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Edit Metadata</h2>
          </div>
          <form class="card-body form-grid" (ngSubmit)="saveMetadata()">
            <div class="form-field form-field-full">
              <label class="form-label" for="metaTitle">Title</label>
              <input id="metaTitle" class="input" name="title" [(ngModel)]="editTitle" />
            </div>
            <div class="form-field">
              <label class="form-label" for="metaTech">Technology</label>
              <input id="metaTech" class="input" name="technology" [(ngModel)]="editTechnology" />
            </div>
            <div class="form-field">
              <label class="form-label" for="metaCat">Category</label>
              <input id="metaCat" class="input" name="category" [(ngModel)]="editCategory" />
            </div>
            <div class="form-field">
              <label class="form-label" for="metaDiff">Difficulty</label>
              <select id="metaDiff" class="select" name="difficulty" [(ngModel)]="editDifficulty">
                <option value="BEGINNER">BEGINNER</option>
                <option value="INTERMEDIATE">INTERMEDIATE</option>
                <option value="ADVANCED">ADVANCED</option>
                <option value="EXPERT">EXPERT</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="metaSev">Severity</label>
              <input id="metaSev" class="input" name="severity" [(ngModel)]="editSeverity" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="metaTags">Tags (comma-separated)</label>
              <input id="metaTags" class="input" name="tags" [(ngModel)]="editTags" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="metaDesc">Description</label>
              <textarea id="metaDesc" class="textarea" name="description" [(ngModel)]="editDescription"></textarea>
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="metaNote">Change Note (optional)</label>
              <input id="metaNote" class="input" name="changeNote" [(ngModel)]="editChangeNote" />
            </div>
            <div class="form-field-full flex justify-between items-center">
              <span class="text-small text-muted">Updates persist directly via PUT /api/v1/trainer/incidents/{{ inc.id }}</span>
              <button type="submit" class="btn btn-primary" [disabled]="saving()">
                {{ saving() ? 'Saving...' : 'Save Metadata' }}
              </button>
            </div>
          </form>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Version History ({{ versions().length }})</h2>
          </div>
          <div class="card-body-flush">
            @if (versions().length === 0) {
              <div class="card-body text-muted">No versions recorded.</div>
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Created By</th>
                      <th>Change Note</th>
                      <th>SHA-256</th>
                      <th>Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (v of versions(); track v.id) {
                      <tr>
                        <td class="font-semibold">v{{ v.versionNumber }}</td>
                        <td>{{ v.createdBy || '—' }}</td>
                        <td class="text-secondary">{{ v.changeNote || '—' }}</td>
                        <td class="mono text-small">{{ v.contentSha256.slice(0, 14) }}…</td>
                        <td class="text-secondary">{{ formatDateTime(v.createdAt) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </section>
      }
    </div>

    <app-confirm-dialog
      [open]="confirmDeleteOpen()"
      title="Delete incident?"
      [message]="'Permanently delete &quot;' + (incident()?.title ?? '') + '&quot; and all version history?'"
      confirmLabel="Delete Incident"
      [destructive]="true"
      [busy]="deleting()"
      (cancelled)="confirmDeleteOpen.set(false)"
      (confirmed)="deleteIncident()"
    ></app-confirm-dialog>
  `,
})
export class TrainerIncidentDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly incidentApi = inject(TrainerIncidentApiService);
  private readonly notifications = inject(NotificationService);
  protected readonly formatDateTime = formatDateTime;

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly confirmDeleteOpen = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly incident = signal<TrainerIncidentDetailView | null>(null);
  protected readonly versions = signal<IncidentVersionRecord[]>([]);
  protected readonly learnerStatus = signal<LearnerCompatibilityResponse | null>(null);
  protected readonly publishingLearner = signal(false);

  protected editTitle = '';
  protected editTechnology = '';
  protected editCategory = '';
  protected editDifficulty = 'INTERMEDIATE';
  protected editSeverity = '';
  protected editTags = '';
  protected editDescription = '';
  protected editChangeNote = '';

  private incidentId = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.incidentId = params.get('id') ?? '';
      if (this.incidentId) {
        this.load();
      }
    });
  }

  protected saveMetadata(): void {
    if (this.saving() || !this.incidentId) return;
    this.saving.set(true);
    const tags = this.editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    this.incidentApi
      .updateMetadata(this.incidentId, {
        title: this.editTitle.trim(),
        technology: this.editTechnology.trim(),
        category: this.editCategory.trim(),
        difficulty: this.editDifficulty,
        severity: this.editSeverity.trim(),
        description: this.editDescription.trim(),
        tags,
        changeNote: this.editChangeNote.trim() || undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updated) => {
          this.applyIncident(updated);
          this.editChangeNote = '';
          this.notifications.success('Metadata updated', `Incident ${updated.id} saved.`);
          this.loadVersions();
        },
        error: (err) => {
          this.notifications.error('Update failed', err?.message ?? 'Unable to save metadata.');
        },
      });
  }

  protected transition(action: 'publish' | 'unpublish' | 'archive'): void {
    const req$ =
      action === 'publish'
        ? this.incidentApi.publish(this.incidentId)
        : action === 'unpublish'
          ? this.incidentApi.unpublish(this.incidentId)
          : this.incidentApi.archive(this.incidentId);
    req$.subscribe({
      next: (updated) => {
        this.applyIncident(updated);
        this.notifications.success('Status updated', `Incident is now ${updated.status}.`);
        this.loadLearnerStatus();
      },
      error: (err) => {
        this.notifications.error('Transition failed', err?.message ?? 'Action rejected.');
      },
    });
  }

  protected exportJson(): void {
    this.incidentApi.exportOriginal(this.incidentId).subscribe({
      next: (raw) => {
        const blob = new Blob([raw], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.incidentId}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      error: (err) => this.notifications.error('Export failed', err?.message ?? 'Unable to export.'),
    });
  }

  protected deleteIncident(): void {
    if (this.deleting()) return;
    this.deleting.set(true);
    this.incidentApi
      .deleteIncident(this.incidentId)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.notifications.success('Incident deleted', `${this.incidentId} removed.`);
          void this.router.navigate(['/trainer/incidents']);
        },
        error: (err) => {
          this.notifications.error('Delete failed', err?.message ?? 'Unable to delete incident.');
        },
      });
  }

  protected publishToLearnerLab(): void {
    if (this.publishingLearner() || !this.incidentId) return;
    this.publishingLearner.set(true);
    this.incidentApi
      .publishToDebugSim(this.incidentId)
      .pipe(finalize(() => this.publishingLearner.set(false)))
      .subscribe({
        next: (res) => {
          this.notifications.success('Published to Learner Lab', res.message);
          this.loadLearnerStatus();
        },
        error: (err) => {
          const details = Array.isArray(err?.details) ? err.details.join(' ') : '';
          this.notifications.error(
            'Learner Lab publish failed',
            details || err?.message || 'Unable to publish to DebugSim.',
          );
        },
      });
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.incidentApi.getDetail(this.incidentId).subscribe({
      next: (inc) => {
        this.applyIncident(inc);
        this.loading.set(false);
        this.loadVersions();
        this.loadLearnerStatus();
      },
      error: (err) => {
        this.errorMessage.set(err?.message ?? 'Unable to load incident.');
        this.loading.set(false);
      },
    });
  }

  private loadLearnerStatus(): void {
    this.incidentApi.getLearnerStatus(this.incidentId).subscribe({
      next: (status) => this.learnerStatus.set(status),
      error: () => this.learnerStatus.set(null),
    });
  }

  private loadVersions(): void {
    this.incidentApi.getVersions(this.incidentId).subscribe({
      next: (v) => this.versions.set(v),
      error: () => this.versions.set([]),
    });
  }

  private applyIncident(inc: TrainerIncidentDetailView): void {
    this.incident.set(inc);
    this.editTitle = inc.title;
    this.editTechnology = inc.technology;
    this.editCategory = inc.category;
    this.editDifficulty = inc.difficulty || 'INTERMEDIATE';
    this.editSeverity = inc.severity || '';
    this.editTags = (inc.tags ?? []).join(', ');
    this.editDescription = inc.description || '';
  }
}
