import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { KnowledgeBaseSummary, KnowledgeBaseVersionInfo } from '../../core/models/api.models';
import { OneClickImportResponse } from '../../core/models/xml-knowledge.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { describeApiError, formatDateTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { XmlOneClickImportComponent } from './xml-one-click-import.component';

@Component({
  selector: 'app-trainer-knowledge-bases',
  imports: [
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    XmlOneClickImportComponent,
  ],
  templateUrl: './trainer-knowledge-bases.component.html',
  styleUrl: './trainer-knowledge-bases.component.scss',
})
export class TrainerKnowledgeBasesComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);

  protected readonly loadingList = signal(true);
  protected readonly listError = signal<string | null>(null);
  protected readonly knowledgeBases = signal<KnowledgeBaseSummary[]>([]);

  protected readonly selectedKb = signal<KnowledgeBaseSummary | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal<string | null>(null);
  protected readonly activeVersionInfo = signal<KnowledgeBaseVersionInfo | null>(null);
  protected readonly selectedVersions = signal<KnowledgeBaseVersionInfo[]>([]);

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.loadKnowledgeBases();
  }

  protected loadKnowledgeBases(): void {
    this.loadingList.set(true);
    this.listError.set(null);
    this.kbService.listAll().subscribe({
      next: (list) => {
        this.knowledgeBases.set(list);
        this.loadingList.set(false);
      },
      error: (err: unknown) => {
        this.listError.set(describeApiError(err, 'Could not load knowledge bases.'));
        this.loadingList.set(false);
      },
    });
  }

  protected onImportFinished(result: OneClickImportResponse | null): void {
    if (result?.status === 'COMPLETED') {
      this.loadKnowledgeBases();
    }
  }

  protected openDetailsById(kbId: string): void {
    const match = this.knowledgeBases().find((kb) => kb.id === kbId);
    if (match) {
      this.openDetails(match);
    }
  }

  protected openDetails(summary: KnowledgeBaseSummary): void {
    this.selectedKb.set(summary);
    this.detailLoading.set(true);
    this.detailError.set(null);
    this.activeVersionInfo.set(null);
    this.selectedVersions.set([]);

    forkJoin({
      activeVersion: this.kbService.getActiveVersion(summary.id).pipe(catchError(() => of(null))),
      versions: this.kbService.listVersions(summary.id).pipe(
        catchError((err: unknown) => {
          this.detailError.set(describeApiError(err, 'Could not load version history.'));
          return of<KnowledgeBaseVersionInfo[]>([]);
        }),
      ),
    }).subscribe({
      next: ({ activeVersion, versions }) => {
        this.activeVersionInfo.set(activeVersion);
        this.selectedVersions.set(versions);
        this.detailLoading.set(false);
      },
      error: (err: unknown) => {
        this.detailError.set(describeApiError(err, 'Could not load knowledge-base details.'));
        this.detailLoading.set(false);
      },
    });
  }

  protected closeDetails(): void {
    this.selectedKb.set(null);
    this.detailError.set(null);
  }
}
