import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  KnowledgeBaseDefinition,
  KnowledgeBaseSummary,
  KnowledgeBaseVersionInfo,
} from '../../core/models/api.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-knowledge-bases',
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
          <h1 class="page-title">Knowledge Bases</h1>
          <p class="page-subtitle">View registered knowledge bases, versions, and verification status.</p>
        </div>
        <a class="btn btn-primary" routerLink="/trainer/add-knowledge">Add Knowledge</a>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      <div class="card">
        @if (loading()) {
          <app-loading-state message="Loading knowledge bases..."></app-loading-state>
        } @else if (items().length === 0) {
          <app-empty-state
            icon="▤"
            title="No knowledge bases registered"
            message="Upload a YAML or JSON file to register your first knowledge base."
          >
            <a class="btn btn-primary" routerLink="/trainer/add-knowledge">Add Knowledge</a>
          </app-empty-state>
        } @else {
          <div class="card-body-flush table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Knowledge Base</th>
                  <th>Version</th>
                  <th>Verification</th>
                  <th>Updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (item of items(); track item.id) {
                  <tr>
                    <td>
                      <div class="font-semibold">{{ item.name || item.id }}</div>
                      <div class="text-small text-muted">{{ item.description || item.id }}</div>
                    </td>
                    <td><span class="code-chip">v{{ item.currentVersion }}</span></td>
                    <td>
                      <app-status-badge
                        [label]="item.verified ? 'Verified' : 'Unverified'"
                        [tone]="item.verified ? 'success' : 'warning'"
                      ></app-status-badge>
                    </td>
                    <td class="text-small text-muted">{{ formatDateTime(item.updatedAt) }}</td>
                    <td>
                      <div class="table-actions">
                        <button type="button" class="btn btn-secondary btn-sm" (click)="openDetails(item)">
                          Open
                        </button>
                        <a
                          class="btn btn-ghost btn-sm"
                          routerLink="/trainer/add-knowledge"
                          [queryParams]="{ update: item.id }"
                        >
                          Publish Version
                        </a>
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

    @if (selected(); as summary) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="selected.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="card-title">{{ summary.name || summary.id }}</h2>
              <p class="card-subtitle mono">{{ summary.id }}</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" (click)="selected.set(null)">×</button>
          </div>

          <div class="modal-body">
            @if (detailLoading()) {
              <app-loading-state message="Loading details..." [compact]="true"></app-loading-state>
            } @else if (selectedDefinition(); as def) {
              <dl class="detail-list">
                <dt>Version</dt>
                <dd><span class="code-chip">v{{ summary.currentVersion }}</span></dd>
                <dt>Verification</dt>
                <dd>
                  <app-status-badge
                    [label]="summary.verified ? 'Verified' : 'Unverified'"
                    [tone]="summary.verified ? 'success' : 'warning'"
                  ></app-status-badge>
                </dd>
                <dt>Description</dt>
                <dd>{{ def.description || '—' }}</dd>
                <dt>Components</dt>
                <dd>{{ def.components.length }}</dd>
                <dt>Relationships</dt>
                <dd>{{ def.relationships.length }}</dd>
                <dt>Rules</dt>
                <dd>{{ def.rules.length }}</dd>
              </dl>

              <details class="mt-4">
                <summary class="text-small font-medium text-secondary" style="cursor: pointer">
                  Version history ({{ selectedVersions().length }})
                </summary>
                <div class="table-wrap mt-2">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Version</th>
                        <th>Status</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (ver of selectedVersions(); track ver.versionNumber) {
                        <tr>
                          <td><span class="code-chip">v{{ ver.versionNumber }}</span></td>
                          <td>
                            <app-status-badge
                              [label]="ver.verified ? 'Verified' : 'Unverified'"
                              [tone]="ver.verified ? 'success' : 'warning'"
                            ></app-status-badge>
                          </td>
                          <td class="text-small text-muted">{{ formatDateTime(ver.createdAt) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </details>
            }
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-danger-outline btn-sm" (click)="deleteTarget.set(summary)">
              Delete
            </button>
            <a
              class="btn btn-secondary"
              routerLink="/trainer/add-knowledge"
              [queryParams]="{ update: summary.id }"
              (click)="selected.set(null)"
            >
              Publish New Version
            </a>
            <a
              class="btn btn-primary"
              routerLink="/trainer/knowledge-explorer"
              [queryParams]="{ kb: summary.id }"
              (click)="selected.set(null)"
            >
              Explore
            </a>
          </div>
        </div>
      </div>
    }

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete Knowledge Base"
      [message]="'Delete ' + (deleteTarget()?.name || deleteTarget()?.id || '') + '? Deletion is blocked if any investigation uses it.'"
      confirmLabel="Delete"
      [destructive]="true"
      [busy]="deleting()"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    ></app-confirm-dialog>
  `,
})
export class TrainerKnowledgeBasesComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<KnowledgeBaseSummary[]>([]);

  protected readonly selected = signal<KnowledgeBaseSummary | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly selectedDefinition = signal<KnowledgeBaseDefinition | null>(null);
  protected readonly selectedVersions = signal<KnowledgeBaseVersionInfo[]>([]);

  protected readonly deleteTarget = signal<KnowledgeBaseSummary | null>(null);
  protected readonly deleting = signal(false);

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.load();
    const openId = this.route.snapshot.queryParamMap.get('open');
    if (openId) {
      // handled when list loads
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.kbService.listAll().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load knowledge bases.');
        this.loading.set(false);
      },
    });
  }

  protected openDetails(summary: KnowledgeBaseSummary): void {
    this.selected.set(summary);
    this.selectedDefinition.set(null);
    this.selectedVersions.set([]);
    this.detailLoading.set(true);
    forkJoin({
      definition: this.kbService.getById(summary.id),
      versions: this.kbService.listVersions(summary.id),
    }).subscribe({
      next: ({ definition, versions }) => {
        this.selectedDefinition.set(definition);
        this.selectedVersions.set(versions);
        this.detailLoading.set(false);
      },
      error: (err: Error) => {
        this.notifications.error('Could not load details', err.message);
        this.detailLoading.set(false);
      },
    });
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.kbService.delete(target.id).subscribe({
      next: () => {
        this.notifications.success('Deleted', `Removed ${target.name || target.id}.`);
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.selected.set(null);
        this.load();
      },
      error: (err: Error) => {
        this.notifications.error('Delete failed', err.message);
        this.deleting.set(false);
        this.deleteTarget.set(null);
      },
    });
  }
}
