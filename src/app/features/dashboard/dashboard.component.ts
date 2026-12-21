import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import {
  Investigation,
  KnowledgeBaseDefinition,
  KnowledgeBaseSummary,
} from '../../core/models/api.models';
import { InvestigationService } from '../../core/services/investigation.service';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { formatDateTime, formatRelativeTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface DashboardKbRow {
  summary: KnowledgeBaseSummary;
  componentsCount: number;
  relationshipsCount: number;
  rulesCount: number;
  enabledRulesCount: number;
}

interface ActivityEntry {
  kbId: string;
  kbName: string;
  action: 'Registered' | 'Updated';
  version: number;
  verified: boolean;
  timestamp: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly investigationService = inject(InvestigationService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly kbRows = signal<DashboardKbRow[]>([]);
  protected readonly investigations = signal<Investigation[]>([]);

  protected readonly totalKnowledgeBases = computed(() => this.kbRows().length);
  protected readonly totalComponents = computed(() =>
    this.kbRows().reduce((sum, row) => sum + row.componentsCount, 0),
  );
  protected readonly totalRelationships = computed(() =>
    this.kbRows().reduce((sum, row) => sum + row.relationshipsCount, 0),
  );
  protected readonly totalRules = computed(() =>
    this.kbRows().reduce((sum, row) => sum + row.rulesCount, 0),
  );
  protected readonly enabledRules = computed(() =>
    this.kbRows().reduce((sum, row) => sum + row.enabledRulesCount, 0),
  );
  protected readonly verifiedCount = computed(
    () => this.kbRows().filter((row) => row.summary.verified).length,
  );
  protected readonly unverifiedCount = computed(
    () => this.kbRows().filter((row) => !row.summary.verified).length,
  );
  protected readonly openInvestigations = computed(
    () => this.investigations().filter((inv) => inv.status === 'OPEN').length,
  );

  protected readonly recentActivity = computed<ActivityEntry[]>(() => {
    const entries: ActivityEntry[] = [];
    for (const row of this.kbRows()) {
      const s = row.summary;
      const isUpdated = s.updatedAt !== s.createdAt || s.currentVersion > 1;
      entries.push({
        kbId: s.id,
        kbName: s.name || s.id,
        action: isUpdated ? 'Updated' : 'Registered',
        version: s.currentVersion,
        verified: s.verified,
        timestamp: isUpdated ? s.updatedAt : s.createdAt,
      });
    }
    return entries.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  });

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatRelativeTime = formatRelativeTime;

  ngOnInit(): void {
    this.loadDashboard();
  }

  protected loadDashboard(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      summaries: this.kbService.listAll(),
      investigations: this.investigationService.listAll().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ summaries, investigations }) => {
        this.investigations.set(investigations);

        if (summaries.length === 0) {
          this.kbRows.set([]);
          this.loading.set(false);
          return;
        }

        const detailRequests = summaries.map((summary) =>
          this.kbService.getById(summary.id).pipe(
            map((def: KnowledgeBaseDefinition): DashboardKbRow => ({
              summary,
              componentsCount: def.components?.length ?? 0,
              relationshipsCount: def.relationships?.length ?? 0,
              rulesCount: def.rules?.length ?? 0,
              enabledRulesCount: (def.rules ?? []).filter((r) => r.enabled).length,
            })),
            catchError(() =>
              of<DashboardKbRow>({
                summary,
                componentsCount: 0,
                relationshipsCount: 0,
                rulesCount: 0,
                enabledRulesCount: 0,
              }),
            ),
          ),
        );

        forkJoin(detailRequests).subscribe({
          next: (rows) => {
            this.kbRows.set(rows);
            this.loading.set(false);
          },
          error: () => {
            this.loading.set(false);
          },
        });
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load dashboard data from the backend.');
        this.loading.set(false);
      },
    });
  }
}
