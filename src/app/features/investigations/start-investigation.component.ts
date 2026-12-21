import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { KnowledgeBaseSummary, KnowledgeBaseVersionInfo } from '../../core/models/api.models';
import { InvestigationService } from '../../core/services/investigation.service';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import { formatDateTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-start-investigation',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
  ],
  templateUrl: './start-investigation.component.html',
  styleUrl: './start-investigation.component.scss',
})
export class StartInvestigationComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly investigationService = inject(InvestigationService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loadingKbs = signal(true);
  protected readonly loadingVersions = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly knowledgeBases = signal<KnowledgeBaseSummary[]>([]);
  protected readonly versions = signal<KnowledgeBaseVersionInfo[]>([]);

  protected readonly form = this.fb.nonNullable.group({
    knowledgeBaseId: ['', Validators.required],
    knowledgeBaseVersion: [1, [Validators.required, Validators.min(1)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: [''],
  });

  protected readonly selectedKb = computed(() =>
    this.knowledgeBases().find((kb) => kb.id === this.form.controls.knowledgeBaseId.value) ?? null,
  );

  protected readonly selectedVersionInfo = computed(
    () =>
      this.versions().find((v) => v.versionNumber === Number(this.form.controls.knowledgeBaseVersion.value)) ??
      null,
  );

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    const preselectKb = this.route.snapshot.queryParamMap.get('kb');
    const preselectVersionRaw = this.route.snapshot.queryParamMap.get('version');
    const preselectVersion = preselectVersionRaw ? Number(preselectVersionRaw) : null;

    this.kbService.listAll().subscribe({
      next: (list) => {
        this.knowledgeBases.set(list);
        this.loadingKbs.set(false);
        if (list.length > 0) {
          const initialKb =
            preselectKb && list.some((k) => k.id === preselectKb) ? preselectKb : list[0].id;
          this.selectKnowledgeBase(
            initialKb,
            Number.isFinite(preselectVersion) ? preselectVersion : null,
          );
        }
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load available knowledge bases.');
        this.loadingKbs.set(false);
      },
    });
  }

  protected onKnowledgeBaseChange(kbId: string): void {
    this.selectKnowledgeBase(kbId, null);
  }

  protected selectKnowledgeBase(kbId: string, preferredVersion: number | null): void {
    this.form.controls.knowledgeBaseId.setValue(kbId);
    this.versions.set([]);
    if (!kbId) {
      return;
    }

    this.loadingVersions.set(true);
    this.kbService.listVersions(kbId).subscribe({
      next: (versions) => {
        this.versions.set(versions);
        const match =
          preferredVersion && versions.some((v) => v.versionNumber === preferredVersion)
            ? preferredVersion
            : (versions.find((v) => v.current)?.versionNumber ?? versions[versions.length - 1]?.versionNumber ?? 1);
        this.form.controls.knowledgeBaseVersion.setValue(match);
        this.loadingVersions.set(false);
      },
      error: (err: Error) => {
        this.notifications.error('Could not load versions', err.message);
        this.loadingVersions.set(false);
      },
    });
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.investigationService
      .create({
        name: raw.name.trim(),
        description: raw.description.trim() || undefined,
        knowledgeBaseId: raw.knowledgeBaseId,
        knowledgeBaseVersion: Number(raw.knowledgeBaseVersion),
      })
      .subscribe({
        next: (created) => {
          this.notifications.success(
            'Investigation created',
            `"${created.name}" is ready for fact entry.`,
          );
          void this.router.navigate(['/investigations', created.id]);
        },
        error: (err: Error) => {
          this.error.set(err.message || 'Could not create investigation.');
          this.submitting.set(false);
        },
      });
  }
}
