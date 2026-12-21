import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Investigation } from '../../core/models/api.models';
import { InvestigationService } from '../../core/services/investigation.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-learner-investigations',
  imports: [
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
          <h1 class="page-title">My Investigations</h1>
          <p class="page-subtitle">Open a previous investigation or start a new one.</p>
        </div>
        <a class="btn btn-primary" routerLink="/learner/start-investigation">Start Investigation</a>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      <div class="card">
        @if (loading()) {
          <app-loading-state message="Loading investigations..."></app-loading-state>
        } @else if (items().length === 0) {
          <app-empty-state
            icon="◈"
            title="No investigations yet"
            message="Use Start Investigation to guide yourself through a configuration check."
          >
            <a class="btn btn-primary" routerLink="/learner/start-investigation">Start Investigation</a>
          </app-empty-state>
        } @else {
          <div class="card-body-flush table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Investigation</th>
                  <th>Knowledge Base</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (item of items(); track item.id) {
                  <tr>
                    <td>
                      <div class="font-semibold">{{ item.name }}</div>
                      @if (item.description) {
                        <div class="text-small text-muted">{{ item.description }}</div>
                      }
                    </td>
                    <td class="text-small text-secondary">
                      {{ item.knowledgeBaseId }} <span class="code-chip">v{{ item.knowledgeBaseVersion }}</span>
                    </td>
                    <td>
                      <app-status-badge
                        [label]="item.status"
                        [tone]="item.status === 'OPEN' ? 'primary' : item.status === 'COMPLETED' ? 'success' : 'neutral'"
                      ></app-status-badge>
                    </td>
                    <td class="text-small text-muted">{{ formatDateTime(item.updatedAt) }}</td>
                    <td>
                      <div class="table-actions">
                        <a class="btn btn-secondary btn-sm" [routerLink]="['/learner/investigations', item.id]">
                          View Results
                        </a>
                        <button type="button" class="btn btn-ghost btn-sm" (click)="deleteTarget.set(item)">
                          Delete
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

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete Investigation"
      [message]="'Delete ' + (deleteTarget()?.name || '') + ' and all recorded facts?'"
      confirmLabel="Delete"
      [destructive]="true"
      [busy]="deleting()"
      (confirmed)="confirmDelete()"
      (cancelled)="deleteTarget.set(null)"
    ></app-confirm-dialog>
  `,
})
export class LearnerInvestigationsComponent implements OnInit {
  private readonly investigationService = inject(InvestigationService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<Investigation[]>([]);
  protected readonly deleteTarget = signal<Investigation | null>(null);
  protected readonly deleting = signal(false);
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.investigationService.listAll().subscribe({
      next: (list) => {
        this.items.set(
          [...list].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
        );
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load investigations.');
        this.loading.set(false);
      },
    });
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.investigationService.delete(target.id).subscribe({
      next: () => {
        this.notifications.success('Deleted', `Removed ${target.name}.`);
        this.deleting.set(false);
        this.deleteTarget.set(null);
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
