import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
  selector: 'app-knowledge-bases',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './knowledge-bases.component.html',
  styleUrl: './knowledge-bases.component.scss',
})
export class KnowledgeBasesComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<KnowledgeBaseSummary[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly verificationFilter = signal<'all' | 'verified' | 'unverified'>('all');

  protected readonly selectedSummary = signal<KnowledgeBaseSummary | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal<string | null>(null);
  protected readonly selectedDefinition = signal<KnowledgeBaseDefinition | null>(null);
  protected readonly selectedVersions = signal<KnowledgeBaseVersionInfo[]>([]);

  protected readonly deleteTarget = signal<KnowledgeBaseSummary | null>(null);
  protected readonly deleting = signal(false);

  protected readonly filteredItems = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const filter = this.verificationFilter();
    return this.items().filter((item) => {
      if (filter === 'verified' && !item.verified) {
        return false;
      }
      if (filter === 'unverified' && item.verified) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.id.toLowerCase().includes(query) ||
        (item.name ?? '').toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query) ||
        (item.domain ?? '').toLowerCase().includes(query)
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
    this.kbService.listAll().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load knowledge bases.');
        this.loading.set(false);
      },
    });
  }

  protected openDetails(summary: KnowledgeBaseSummary): void {
    this.selectedSummary.set(summary);
    this.selectedDefinition.set(null);
    this.selectedVersions.set([]);
    this.detailError.set(null);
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
        this.detailError.set(err.message || 'Failed to load knowledge base details.');
        this.detailLoading.set(false);
      },
    });
  }

  protected closeDetails(): void {
    this.selectedSummary.set(null);
    this.selectedDefinition.set(null);
    this.selectedVersions.set([]);
  }

  protected requestDelete(summary: KnowledgeBaseSummary): void {
    this.deleteTarget.set(summary);
  }

  protected cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.kbService.delete(target.id).subscribe({
      next: () => {
        this.notifications.success(
          'Knowledge base deleted',
          `Removed "${target.name || target.id}" and its stored versions.`,
        );
        this.deleting.set(false);
        this.deleteTarget.set(null);
        if (this.selectedSummary()?.id === target.id) {
          this.closeDetails();
        }
        this.loadList();
      },
      error: (err: Error) => {
        this.notifications.error('Delete failed', err.message || 'Could not delete knowledge base.');
        this.deleting.set(false);
        this.deleteTarget.set(null);
      },
    });
  }
}
