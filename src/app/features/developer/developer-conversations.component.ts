import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { DeveloperConversationRecord } from '../../core/models/incident-platform.models';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';

@Component({
  selector: 'app-developer-conversations',
  imports: [
    FormsModule,
    RouterLink,
    LoadingStateComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Conversation History</h1>
          <p class="page-subtitle">
            Manage your saved Developer Mentor troubleshooting threads.
          </p>
        </div>
        <a class="btn btn-primary" routerLink="/developer/mentor">Open Developer Mentor</a>
      </div>

      @if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      }

      <div class="card">
        <div class="card-body-flush">
          @if (loading()) {
            <div style="padding: 20px">
              <app-loading-state message="Loading conversations..."></app-loading-state>
            </div>
          } @else if (conversations().length === 0) {
            <div style="padding: 20px">
              <app-empty-state
                title="No conversations yet"
                message="Start asking questions in the Developer Mentor to build your troubleshooting history."
              ></app-empty-state>
            </div>
          } @else {
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Created</th>
                    <th>Last Updated</th>
                    <th style="text-align: right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (conv of conversations(); track conv.id) {
                    <tr>
                      <td>
                        @if (renamingId() === conv.id) {
                          <form class="flex gap-2 items-center" (ngSubmit)="saveRename(conv.id)">
                            <input
                              type="text"
                              class="input"
                              style="max-width: 320px"
                              [(ngModel)]="renameDraft"
                              [name]="'title-' + conv.id"
                              aria-label="New conversation title"
                            />
                            <button type="submit" class="btn btn-primary btn-sm">Save</button>
                            <button
                              type="button"
                              class="btn btn-ghost btn-sm"
                              (click)="renamingId.set(null)"
                            >
                              Cancel
                            </button>
                          </form>
                        } @else {
                          <a
                            class="font-semibold"
                            [routerLink]="['/developer/mentor']"
                            [queryParams]="{ conversationId: conv.id }"
                          >
                            {{ conv.title }}
                          </a>
                          <div class="text-small text-muted mono">{{ conv.id }}</div>
                        }
                      </td>
                      <td class="text-secondary">{{ formatDateTime(conv.createdAt) }}</td>
                      <td class="text-secondary">{{ formatDateTime(conv.updatedAt) }}</td>
                      <td>
                        <div class="table-actions">
                          <a
                            class="btn btn-secondary btn-sm"
                            [routerLink]="['/developer/mentor']"
                            [queryParams]="{ conversationId: conv.id }"
                          >
                            Open
                          </a>
                          <button
                            type="button"
                            class="btn btn-secondary btn-sm"
                            (click)="beginRename(conv)"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            class="btn btn-danger-outline btn-sm"
                            (click)="deleteTarget.set(conv)"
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
          }
        </div>
      </div>
    </div>

    <app-confirm-dialog
      [open]="deleteTarget() !== null"
      title="Delete conversation?"
      [message]="'Permanently delete &quot;' + (deleteTarget()?.title ?? '') + '&quot;?'"
      confirmLabel="Delete"
      [destructive]="true"
      [busy]="deleting()"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    ></app-confirm-dialog>
  `,
})
export class DeveloperConversationsComponent implements OnInit {
  private readonly developerApi = inject(DeveloperApiService);
  private readonly notifications = inject(NotificationService);
  protected readonly formatDateTime = formatDateTime;

  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly conversations = signal<DeveloperConversationRecord[]>([]);
  protected readonly renamingId = signal<string | null>(null);
  protected renameDraft = '';
  protected readonly deleteTarget = signal<DeveloperConversationRecord | null>(null);
  protected readonly deleting = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected beginRename(conv: DeveloperConversationRecord): void {
    this.renamingId.set(conv.id);
    this.renameDraft = conv.title;
  }

  protected saveRename(id: string): void {
    const title = this.renameDraft.trim();
    if (!title) return;
    this.developerApi.renameConversation(id, title).subscribe({
      next: (updated) => {
        this.conversations.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        this.renamingId.set(null);
        this.notifications.success('Conversation renamed');
      },
      error: (err) => {
        this.notifications.error('Rename failed', err?.message ?? 'Unable to rename.');
      },
    });
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.developerApi
      .deleteConversation(target.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.conversations.update((list) => list.filter((c) => c.id !== target.id));
          this.deleteTarget.set(null);
          this.notifications.success('Conversation deleted');
        },
        error: (err) => {
          this.notifications.error('Delete failed', err?.message ?? 'Unable to delete.');
        },
      });
  }

  private load(): void {
    this.loading.set(true);
    this.developerApi.listConversations().subscribe({
      next: (list) => {
        this.conversations.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.message ?? 'Unable to load conversation history.');
        this.loading.set(false);
      },
    });
  }
}
