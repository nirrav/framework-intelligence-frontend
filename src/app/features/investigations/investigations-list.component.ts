import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Investigation, InvestigationStatus } from '../../core/models/api.models';
import { InvestigationService } from '../../core/services/investigation.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-investigations-list',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './investigations-list.component.html',
  styleUrl: './investigations-list.component.scss',
})
export class InvestigationsListComponent implements OnInit {
  private readonly investigationService = inject(InvestigationService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<Investigation[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<'ALL' | InvestigationStatus>('ALL');

  protected readonly deleteTarget = signal<Investigation | null>(null);
  protected readonly deleting = signal(false);

  protected readonly filteredItems = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();
    return this.items().filter((item) => {
      if (status !== 'ALL' && item.status !== status) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q) ||
        item.knowledgeBaseId.toLowerCase().includes(q)
      );
    });
  });

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.loadList();
  }

  protected loadList(): void {
    this.loading.set(true);
    this.error.set(null);
    this.investigationService.listAll().subscribe({
      next: (list) => {
        const sorted = [...list].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
        this.items.set(sorted);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load investigations.');
        this.loading.set(false);
      },
    });
  }

  protected statusTone(status: InvestigationStatus): BadgeTone {
    switch (status) {
      case 'OPEN':
        return 'primary';
      case 'COMPLETED':
        return 'success';
      case 'CANCELLED':
        return 'neutral';
    }
  }

  protected requestDelete(item: Investigation): void {
    this.deleteTarget.set(item);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.investigationService.delete(target.id).subscribe({
      next: () => {
        this.notifications.success('Investigation deleted', `Removed "${target.name}".`);
        this.deleting.set(false);
        this.deleteTarget.set(null);
        this.loadList();
      },
      error: (err: Error) => {
        this.notifications.error('Delete failed', err.message || 'Could not delete investigation.');
        this.deleting.set(false);
        this.deleteTarget.set(null);
      },
    });
  }
}
