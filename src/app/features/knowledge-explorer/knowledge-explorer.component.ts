import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { KnowledgeBaseSummary, KnowledgeBaseVersionInfo } from '../../core/models/api.models';
import {
  BaseSectionRecord,
  DataElementRow,
  DatabaseRelationship,
  DatabaseRule,
  EXPLORER_SECTIONS,
  ExplorerSectionKey,
  KnowledgeScopeFilter,
  LabelRecordRow,
  LookupDataGroupRow,
  LookupRecordRow,
  MetadataRecordRow,
  RelationshipConditionEntry,
  UiMetadataPropertyRow,
} from '../../core/models/xml-knowledge.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { KnowledgeExplorerService } from '../../core/services/knowledge-explorer.service';
import {
  describeApiError,
  formatDateTime,
  formatFactValue,
  getOperatorCode,
} from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-knowledge-explorer',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
  ],
  templateUrl: './knowledge-explorer.component.html',
  styleUrl: './knowledge-explorer.component.scss',
})
export class KnowledgeExplorerComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly explorerService = inject(KnowledgeExplorerService);
  private readonly route = inject(ActivatedRoute);

  protected readonly sections = EXPLORER_SECTIONS;

  protected readonly loadingList = signal(true);
  protected readonly loadingVersions = signal(false);
  protected readonly loadingData = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dataError = signal<string | null>(null);

  protected readonly summaries = signal<KnowledgeBaseSummary[]>([]);
  protected readonly selectedKbId = signal('');
  protected readonly versions = signal<KnowledgeBaseVersionInfo[]>([]);
  protected readonly activeVersion = signal<KnowledgeBaseVersionInfo | null>(null);
  protected readonly selectedVersion = signal<number | null>(null);
  protected readonly selectedSection = signal<ExplorerSectionKey>('metadataRecords');

  // Scope filters
  protected readonly companyFilter = signal('');
  protected readonly configVersionFilter = signal('');
  protected readonly contextFilter = signal('');
  protected readonly enabledOnly = signal(false);

  // Loaded data per section
  protected readonly metadataRecords = signal<MetadataRecordRow[]>([]);
  protected readonly uiProperties = signal<UiMetadataPropertyRow[]>([]);
  protected readonly dataElements = signal<DataElementRow[]>([]);
  protected readonly labels = signal<LabelRecordRow[]>([]);
  protected readonly lookups = signal<LookupRecordRow[]>([]);
  protected readonly lookupDataGroups = signal<LookupDataGroupRow[]>([]);
  protected readonly relationships = signal<DatabaseRelationship[]>([]);
  protected readonly rules = signal<DatabaseRule[]>([]);

  protected readonly expandedId = signal<string | null>(null);

  protected readonly getOperatorCode = getOperatorCode;
  protected readonly formatFactValue = formatFactValue;
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    const initialKb = this.route.snapshot.queryParamMap.get('kb');
    const initialVersionRaw = this.route.snapshot.queryParamMap.get('version');
    const initialVersion = initialVersionRaw ? Number(initialVersionRaw) : null;
    const initialSection = this.route.snapshot.queryParamMap.get('section') as ExplorerSectionKey | null;

    if (initialSection && EXPLORER_SECTIONS.some((s) => s.key === initialSection)) {
      this.selectedSection.set(initialSection);
    }

    this.kbService.listAll().subscribe({
      next: (list) => {
        this.summaries.set(list);
        this.loadingList.set(false);
        if (list.length === 0) {
          return;
        }
        const match = initialKb && list.some((k) => k.id === initialKb) ? initialKb : list[0].id;
        this.selectKnowledgeBase(
          match,
          initialVersion !== null && Number.isFinite(initialVersion) && initialVersion > 0
            ? initialVersion
            : null,
        );
      },
      error: (err: unknown) => {
        this.error.set(describeApiError(err, 'Failed to load knowledge bases.'));
        this.loadingList.set(false);
      },
    });
  }

  protected selectKnowledgeBase(kbId: string, requestedVersion: number | null = null): void {
    if (!kbId) return;
    this.selectedKbId.set(kbId);
    this.expandedId.set(null);
    this.error.set(null);
    this.dataError.set(null);
    this.loadingVersions.set(true);
    this.clearRecords();

    forkJoin({
      activeVersion: this.kbService.getActiveVersion(kbId).pipe(catchError(() => of(null))),
      versions: this.kbService.listVersions(kbId),
    }).subscribe({
      next: ({ activeVersion, versions }) => {
        this.activeVersion.set(activeVersion);
        this.versions.set(versions);
        this.loadingVersions.set(false);

        const resolvedVersion =
          requestedVersion && versions.some((v) => v.versionNumber === requestedVersion)
            ? requestedVersion
            : activeVersion?.versionNumber ?? versions.find((v) => v.current)?.versionNumber ?? versions[0]?.versionNumber ?? null;

        this.selectedVersion.set(resolvedVersion);
        if (resolvedVersion !== null) {
          this.loadCurrentSection();
        }
      },
      error: (err: unknown) => {
        this.error.set(describeApiError(err, 'Failed to load knowledge-base versions.'));
        this.loadingVersions.set(false);
      },
    });
  }

  protected selectVersion(versionValue: number | string): void {
    const version = Number(versionValue);
    if (!Number.isFinite(version) || version <= 0) return;
    this.selectedVersion.set(version);
    this.expandedId.set(null);
    this.loadCurrentSection();
  }

  protected selectSection(section: ExplorerSectionKey): void {
    this.selectedSection.set(section);
    this.expandedId.set(null);
    this.loadCurrentSection();
  }

  protected applyFilters(): void {
    this.expandedId.set(null);
    this.loadCurrentSection();
  }

  protected clearFilters(): void {
    this.companyFilter.set('');
    this.configVersionFilter.set('');
    this.contextFilter.set('');
    this.enabledOnly.set(false);
    this.expandedId.set(null);
    this.loadCurrentSection();
  }

  protected hasActiveFilters(): boolean {
    return Boolean(
      this.companyFilter().trim() ||
        this.configVersionFilter().trim() ||
        this.contextFilter().trim() ||
        (this.selectedSection() === 'rules' && this.enabledOnly()),
    );
  }

  protected loadCurrentSection(): void {
    const kbId = this.selectedKbId();
    const version = this.selectedVersion();
    const section = this.selectedSection();
    if (!kbId || version === null) {
      return;
    }

    const filter: KnowledgeScopeFilter = {
      company: this.companyFilter(),
      configVersion: this.configVersionFilter(),
      context: this.contextFilter(),
    };

    this.loadingData.set(true);
    this.dataError.set(null);

    if (section === 'relationships') {
      this.explorerService.getRelationships(kbId, version, filter).subscribe({
        next: (rows) => {
          this.relationships.set(rows);
          this.loadingData.set(false);
        },
        error: (err: unknown) => {
          this.relationships.set([]);
          this.dataError.set(describeApiError(err, 'Failed to load relationships.'));
          this.loadingData.set(false);
        },
      });
      return;
    }

    if (section === 'rules') {
      this.explorerService.getRules(kbId, version, filter, this.enabledOnly()).subscribe({
        next: (rows) => {
          this.rules.set(rows);
          this.loadingData.set(false);
        },
        error: (err: unknown) => {
          this.rules.set([]);
          this.dataError.set(describeApiError(err, 'Failed to load rules.'));
          this.loadingData.set(false);
        },
      });
      return;
    }

    this.explorerService.getSectionRecords<BaseSectionRecord>(kbId, version, section, filter).subscribe({
      next: (rows) => {
        switch (section) {
          case 'metadataRecords':
            this.metadataRecords.set(rows as MetadataRecordRow[]);
            break;
          case 'uiMetadataProperties':
            this.uiProperties.set(rows as UiMetadataPropertyRow[]);
            break;
          case 'dataElements':
            this.dataElements.set(rows as DataElementRow[]);
            break;
          case 'labels':
            this.labels.set(rows as LabelRecordRow[]);
            break;
          case 'lookups':
            this.lookups.set(rows as LookupRecordRow[]);
            break;
          case 'lookupDataGroups':
            this.lookupDataGroups.set(rows as LookupDataGroupRow[]);
            break;
        }
        this.loadingData.set(false);
      },
      error: (err: unknown) => {
        this.dataError.set(describeApiError(err, 'Failed to load section records.'));
        this.loadingData.set(false);
      },
    });
  }

  protected currentRecordCount(): number {
    switch (this.selectedSection()) {
      case 'metadataRecords':
        return this.metadataRecords().length;
      case 'uiMetadataProperties':
        return this.uiProperties().length;
      case 'dataElements':
        return this.dataElements().length;
      case 'labels':
        return this.labels().length;
      case 'lookups':
        return this.lookups().length;
      case 'lookupDataGroups':
        return this.lookupDataGroups().length;
      case 'relationships':
        return this.relationships().length;
      case 'rules':
        return this.rules().length;
    }
  }

  protected toggleExpanded(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  protected objectEntries(record: Record<string, unknown> | undefined | null): [string, unknown][] {
    if (!record) return [];
    return Object.entries(record);
  }

  protected formatCondition(cond: RelationshipConditionEntry | Record<string, unknown>): string {
    const obj = cond as Record<string, unknown>;
    const field = typeof obj['field'] === 'string' ? obj['field'] : '';
    const op = getOperatorCode(obj['operator'] as string | { code: string } | undefined);
    const val = obj['expectedValue'];
    if (!field) {
      return Object.entries(obj)
        .map(([k, v]) => `${k}: ${formatFactValue(v)}`)
        .join(', ');
    }
    return val !== undefined && val !== null
      ? `${field} ${op} ${formatFactValue(val)}`
      : `${field} ${op}`;
  }

  protected severityTone(severity: string): BadgeTone {
    switch (severity) {
      case 'CRITICAL':
      case 'ERROR':
        return 'danger';
      case 'WARNING':
        return 'warning';
      case 'INFO':
        return 'info';
      default:
        return 'neutral';
    }
  }

  protected sectionLabel(key: ExplorerSectionKey): string {
    return EXPLORER_SECTIONS.find((s) => s.key === key)?.label ?? key;
  }

  private clearRecords(): void {
    this.metadataRecords.set([]);
    this.uiProperties.set([]);
    this.dataElements.set([]);
    this.labels.set([]);
    this.lookups.set([]);
    this.lookupDataGroups.set([]);
    this.relationships.set([]);
    this.rules.set([]);
  }
}
