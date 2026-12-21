import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  ComponentDefinition,
  KnowledgeBaseDefinition,
  KnowledgeBaseSummary,
  KnowledgeBaseVersionInfo,
  Provenance,
  RelationshipDefinition,
  RuleDefinition,
} from '../../core/models/api.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import {
  formatDateTime,
  formatFactValue,
  getOperatorCode,
  getRelationshipTypeValue,
} from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface ProvenanceEntry {
  scope: 'Knowledge Base' | 'Component' | 'Relationship' | 'Rule';
  id: string;
  label: string;
  provenance: Provenance | null | undefined;
}

@Component({
  selector: 'app-knowledge-explorer',
  imports: [FormsModule, RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  templateUrl: './knowledge-explorer.component.html',
  styleUrl: './knowledge-explorer.component.scss',
})
export class KnowledgeExplorerComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly route = inject(ActivatedRoute);

  protected readonly loadingList = signal(true);
  protected readonly loadingKb = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly summaries = signal<KnowledgeBaseSummary[]>([]);
  protected readonly selectedKbId = signal('');
  protected readonly versions = signal<KnowledgeBaseVersionInfo[]>([]);
  protected readonly selectedVersion = signal<number | null>(null);
  protected readonly definition = signal<KnowledgeBaseDefinition | null>(null);

  protected readonly activeTab = signal<'components' | 'relationships' | 'rules' | 'provenance' | 'versions'>('components');
  protected readonly searchTerm = signal('');
  protected readonly severityFilter = signal<string>('ALL');
  protected readonly verificationFilter = signal<'all' | 'verified' | 'unverified'>('all');
  protected readonly expandedId = signal<string | null>(null);

  protected readonly filteredComponents = computed<ComponentDefinition[]>(() => {
    const def = this.definition();
    if (!def) return [];
    const q = this.searchTerm().trim().toLowerCase();
    const ver = this.verificationFilter();
    return def.components.filter((c) => {
      if (ver === 'verified' && !c.provenance?.verified) return false;
      if (ver === 'unverified' && c.provenance?.verified) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        (c.name ?? '').toLowerCase().includes(q) ||
        (c.type ?? '').toLowerCase().includes(q) ||
        (c.category ?? '').toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly filteredRelationships = computed<RelationshipDefinition[]>(() => {
    const def = this.definition();
    if (!def) return [];
    const q = this.searchTerm().trim().toLowerCase();
    const ver = this.verificationFilter();
    return def.relationships.filter((r) => {
      if (ver === 'verified' && !r.provenance?.verified) return false;
      if (ver === 'unverified' && r.provenance?.verified) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.sourceComponentId.toLowerCase().includes(q) ||
        r.targetComponentId.toLowerCase().includes(q) ||
        getRelationshipTypeValue(r.relationshipType).toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly filteredRules = computed<RuleDefinition[]>(() => {
    const def = this.definition();
    if (!def) return [];
    const q = this.searchTerm().trim().toLowerCase();
    const sev = this.severityFilter();
    const ver = this.verificationFilter();
    return def.rules.filter((r) => {
      if (sev !== 'ALL' && r.severity !== sev) return false;
      if (ver === 'verified' && !r.provenance?.verified) return false;
      if (ver === 'unverified' && r.provenance?.verified) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        (r.name ?? '').toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        (r.conclusion?.code ?? '').toLowerCase().includes(q) ||
        (r.conditions ?? []).some((c) => c.field.toLowerCase().includes(q))
      );
    });
  });

  protected readonly provenanceEntries = computed<ProvenanceEntry[]>(() => {
    const def = this.definition();
    if (!def) return [];
    const q = this.searchTerm().trim().toLowerCase();
    const ver = this.verificationFilter();

    const all: ProvenanceEntry[] = [
      {
        scope: 'Knowledge Base',
        id: def.id,
        label: def.name || def.id,
        provenance: def.provenance,
      },
      ...def.components.map((c) => ({
        scope: 'Component' as const,
        id: c.id,
        label: c.name || c.id,
        provenance: c.provenance,
      })),
      ...def.relationships.map((r) => ({
        scope: 'Relationship' as const,
        id: r.id,
        label: `${r.sourceComponentId} → ${r.targetComponentId}`,
        provenance: r.provenance,
      })),
      ...def.rules.map((r) => ({
        scope: 'Rule' as const,
        id: r.id,
        label: r.name || r.id,
        provenance: r.provenance,
      })),
    ];

    return all.filter((entry) => {
      const isVerified = Boolean(entry.provenance?.verified);
      if (ver === 'verified' && !isVerified) return false;
      if (ver === 'unverified' && isVerified) return false;
      if (!q) return true;
      return (
        entry.id.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q) ||
        entry.scope.toLowerCase().includes(q) ||
        (entry.provenance?.source ?? '').toLowerCase().includes(q) ||
        (entry.provenance?.reference ?? '').toLowerCase().includes(q)
      );
    });
  });

  protected readonly getOperatorCode = getOperatorCode;
  protected readonly getRelationshipTypeValue = getRelationshipTypeValue;
  protected readonly formatFactValue = formatFactValue;
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    const initialKb = this.route.snapshot.queryParamMap.get('kb');
    const initialVersionRaw = this.route.snapshot.queryParamMap.get('version');
    const initialVersion = initialVersionRaw ? Number(initialVersionRaw) : null;

    this.kbService.listAll().subscribe({
      next: (list) => {
        this.summaries.set(list);
        this.loadingList.set(false);
        if (list.length === 0) {
          return;
        }
        const match = initialKb && list.some((k) => k.id === initialKb) ? initialKb : list[0].id;
        this.selectKnowledgeBase(match, Number.isFinite(initialVersion) ? initialVersion : null);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load knowledge bases.');
        this.loadingList.set(false);
      },
    });
  }

  protected selectKnowledgeBase(kbId: string, requestedVersion: number | null = null): void {
    if (!kbId) {
      return;
    }
    this.selectedKbId.set(kbId);
    this.expandedId.set(null);
    this.error.set(null);
    this.loadingKb.set(true);

    const summary = this.summaries().find((s) => s.id === kbId);
    const versionToLoad = requestedVersion ?? summary?.currentVersion ?? null;

    forkJoin({
      versions: this.kbService.listVersions(kbId),
      record: versionToLoad
        ? this.kbService.getVersion(kbId, versionToLoad)
        : this.kbService.getById(kbId),
    }).subscribe({
      next: ({ versions, record }) => {
        this.versions.set(versions);
        if ('knowledgeBase' in record) {
          this.definition.set(record.knowledgeBase);
          this.selectedVersion.set(record.versionNumber);
        } else {
          this.definition.set(record);
          this.selectedVersion.set(versions.find((v) => v.current)?.versionNumber ?? null);
        }
        this.loadingKb.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load knowledge base definition.');
        this.loadingKb.set(false);
      },
    });
  }

  protected selectVersion(versionNumber: number): void {
    const kbId = this.selectedKbId();
    if (!kbId) return;
    this.loadingKb.set(true);
    this.expandedId.set(null);
    this.kbService.getVersion(kbId, Number(versionNumber)).subscribe({
      next: (record) => {
        this.selectedVersion.set(record.versionNumber);
        this.definition.set(record.knowledgeBase);
        this.loadingKb.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load selected version.');
        this.loadingKb.set(false);
      },
    });
  }

  protected toggleExpanded(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  protected objectEntries(record: Record<string, unknown> | undefined | null): [string, unknown][] {
    if (!record) return [];
    return Object.entries(record);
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
}
