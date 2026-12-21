import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import {
  KnowledgeBaseDefinition,
  KnowledgeBaseSummary,
  KnowledgeBaseVersionInfo,
  SuggestedFactField,
} from '../../core/models/api.models';
import { FactService } from '../../core/services/fact.service';
import { InferenceService } from '../../core/services/inference.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import { extractSuggestedFactFields } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-learner-start-investigation',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Start Investigation</h1>
          <p class="page-subtitle">Follow the four steps below to diagnose your issue.</p>
        </div>
        <a class="btn btn-secondary" routerLink="/learner/dashboard">← Back</a>
      </div>

      <div class="stepper-bar" aria-label="Investigation steps">
        <div class="step" [class.active]="step() === 1" [class.completed]="step() > 1">
          <span class="step-num">{{ step() > 1 ? '✓' : '1' }}</span> Knowledge Base
        </div>
        <div class="step" [class.active]="step() === 2" [class.completed]="step() > 2">
          <span class="step-num">{{ step() > 2 ? '✓' : '2' }}</span> Details
        </div>
        <div class="step" [class.active]="step() === 3" [class.completed]="step() > 3">
          <span class="step-num">{{ step() > 3 ? '✓' : '3' }}</span> Facts
        </div>
        <div class="step" [class.active]="step() === 4">
          <span class="step-num">4</span> Review &amp; Submit
        </div>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loadingKbs()) {
        <div class="card">
          <app-loading-state message="Loading available knowledge bases..."></app-loading-state>
        </div>
      } @else if (knowledgeBases().length === 0) {
        <div class="card">
          <app-empty-state
            icon="▤"
            title="No knowledge bases available"
            message="Please ask a trainer to register a knowledge base before starting an investigation."
          ></app-empty-state>
        </div>
      } @else {
        <!-- Step 1: Select KB & version -->
        @if (step() === 1) {
          <div class="card">
            <div class="card-body">
              <h2 class="card-title">Step 1: Select a knowledge base and version</h2>
              <div class="form-grid mt-4">
                <div class="form-field">
                  <label class="form-label" for="kbSel">Knowledge Base</label>
                  <select
                    id="kbSel"
                    class="select"
                    [ngModel]="selectedKbId()"
                    (ngModelChange)="onKbChange($event)"
                  >
                    @for (kb of knowledgeBases(); track kb.id) {
                      <option [value]="kb.id">{{ kb.name || kb.id }}</option>
                    }
                  </select>
                </div>
                <div class="form-field">
                  <label class="form-label" for="verSel">Version</label>
                  <select
                    id="verSel"
                    class="select"
                    [disabled]="loadingVersions()"
                    [ngModel]="selectedVersion()"
                    (ngModelChange)="onVersionChange(+$event)"
                  >
                    @for (ver of versions(); track ver.versionNumber) {
                      <option [value]="ver.versionNumber">
                        Version {{ ver.versionNumber }}{{ ver.current ? ' (Latest)' : '' }}
                      </option>
                    }
                  </select>
                </div>
              </div>

              @if (selectedVersionInfo() && !selectedVersionInfo()?.verified) {
                <div class="alert alert-warning mt-4">
                  This knowledge base version is marked as unverified. Results should be reviewed carefully.
                </div>
              }

              <div class="step-actions mt-4">
                <button type="button" class="btn btn-primary" [disabled]="loadingVersions()" (click)="step.set(2)">
                  Continue →
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Step 2: Title & description -->
        @if (step() === 2) {
          <div class="card">
            <div class="card-body">
              <h2 class="card-title">Step 2: Describe your investigation</h2>
              <div class="form-grid mt-4">
                <div class="form-field form-field-full">
                  <label class="form-label" for="invTitle">Investigation title <span class="required">*</span></label>
                  <input
                    id="invTitle"
                    type="text"
                    class="input"
                    placeholder="e.g. Missing First Name label"
                    [ngModel]="title()"
                    (ngModelChange)="title.set($event)"
                  />
                </div>
                <div class="form-field form-field-full">
                  <label class="form-label" for="invDesc">Description</label>
                  <textarea
                    id="invDesc"
                    class="textarea"
                    rows="3"
                    placeholder="Briefly describe what you noticed."
                    [ngModel]="description()"
                    (ngModelChange)="description.set($event)"
                  ></textarea>
                </div>
              </div>

              <div class="step-actions mt-4">
                <button type="button" class="btn btn-secondary" (click)="step.set(1)">← Back</button>
                <button type="button" class="btn btn-primary" [disabled]="!title().trim()" (click)="step.set(3)">
                  Continue →
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Step 3: Enter investigation facts -->
        @if (step() === 3) {
          <div class="card">
            <div class="card-body">
              <h2 class="card-title">Step 3: Enter what you know</h2>
              <p class="text-secondary text-small mt-2">
                Answer any questions you have information for. You can leave unknown items blank.
              </p>

              @if (suggestedFields().length === 0) {
                <p class="text-muted text-small mt-4">No guided questions are defined in this knowledge base version.</p>
              } @else {
                <div class="questions-grid mt-4">
                  @for (field of suggestedFields(); track field.name) {
                    <div class="question-item">
                      <label class="form-label">{{ field.label }}</label>
                      @if (field.inferredType === 'boolean') {
                        <select
                          class="select"
                          [ngModel]="factValue(field.name)"
                          (ngModelChange)="setFactValue(field.name, $event)"
                        >
                          <option value="">Not sure / Skip</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      } @else {
                        <input
                          [type]="field.inferredType === 'number' ? 'number' : 'text'"
                          class="input"
                          [placeholder]="field.suggestedValues.length ? 'e.g. ' + field.suggestedValues.join(', ') : 'Optional'"
                          [ngModel]="factValue(field.name)"
                          (ngModelChange)="setFactValue(field.name, $event)"
                        />
                      }
                    </div>
                  }
                </div>
              }

              <div class="step-actions mt-4">
                <button type="button" class="btn btn-secondary" (click)="step.set(2)">← Back</button>
                <button type="button" class="btn btn-primary" (click)="step.set(4)">Review &amp; Submit →</button>
              </div>
            </div>
          </div>
        }

        <!-- Step 4: Review & submit -->
        @if (step() === 4) {
          <div class="card">
            <div class="card-body">
              <h2 class="card-title">Step 4: Review and submit</h2>
              <dl class="detail-list mt-4">
                <dt>Knowledge Base</dt>
                <dd>{{ selectedKbName() }} <span class="code-chip">v{{ selectedVersion() }}</span></dd>
                <dt>Title</dt>
                <dd class="font-semibold">{{ title() }}</dd>
                <dt>Description</dt>
                <dd>{{ description() || '—' }}</dd>
                <dt>Facts Provided</dt>
                <dd>
                  @if (enteredFacts().length === 0) {
                    <span class="text-muted">None entered yet (you can still run and review missing information).</span>
                  } @else {
                    <div class="flex gap-2 wrap">
                      @for (entry of enteredFacts(); track entry.name) {
                        <app-status-badge [label]="entry.label + ': ' + entry.raw" tone="info"></app-status-badge>
                      }
                    </div>
                  }
                </dd>
              </dl>

              <div class="step-actions mt-4">
                <button type="button" class="btn btn-secondary" [disabled]="submitting()" (click)="step.set(3)">
                  ← Back
                </button>
                <button type="button" class="btn btn-primary btn-lg" [disabled]="submitting()" (click)="submitInvestigation()">
                  @if (submitting()) {
                    <span class="spinner spinner-light"></span>
                    Running Diagnosis...
                  } @else {
                    Submit &amp; Run Diagnosis
                  }
                </button>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .questions-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .question-item {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .step-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 16px;
      border-top: 1px solid var(--fie-border);
    }
    @media (max-width: 768px) {
      .questions-grid { grid-template-columns: 1fr; }
    }
  `,
})
export class LearnerStartInvestigationComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly investigationService = inject(InvestigationService);
  private readonly factService = inject(FactService);
  private readonly inferenceService = inject(InferenceService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly step = signal<1 | 2 | 3 | 4>(1);
  protected readonly loadingKbs = signal(true);
  protected readonly loadingVersions = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly knowledgeBases = signal<KnowledgeBaseSummary[]>([]);
  protected readonly versions = signal<KnowledgeBaseVersionInfo[]>([]);
  protected readonly selectedKbId = signal('');
  protected readonly selectedVersion = signal(1);
  protected readonly boundDefinition = signal<KnowledgeBaseDefinition | null>(null);

  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly factValues = signal<Record<string, string>>({});

  protected readonly suggestedFields = computed<SuggestedFactField[]>(() =>
    extractSuggestedFactFields(this.boundDefinition()),
  );

  protected readonly selectedKbName = computed(
    () => this.knowledgeBases().find((k) => k.id === this.selectedKbId())?.name || this.selectedKbId(),
  );

  protected readonly selectedVersionInfo = computed(
    () => this.versions().find((v) => v.versionNumber === this.selectedVersion()) ?? null,
  );

  protected readonly enteredFacts = computed(() =>
    this.suggestedFields()
      .map((field) => ({
        field,
        name: field.name,
        label: field.label,
        raw: (this.factValues()[field.name] ?? '').trim(),
      }))
      .filter((entry) => entry.raw !== ''),
  );

  ngOnInit(): void {
    this.kbService.listAll().subscribe({
      next: (list) => {
        this.knowledgeBases.set(list);
        this.loadingKbs.set(false);
        if (list.length > 0) {
          this.onKbChange(list[0].id);
        }
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load knowledge bases.');
        this.loadingKbs.set(false);
      },
    });
  }

  protected onKbChange(kbId: string): void {
    this.selectedKbId.set(kbId);
    this.versions.set([]);
    this.boundDefinition.set(null);
    if (!kbId) return;
    this.loadingVersions.set(true);
    this.kbService.listVersions(kbId).subscribe({
      next: (versions) => {
        this.versions.set(versions);
        const latest = versions.find((v) => v.current)?.versionNumber ?? versions[0]?.versionNumber ?? 1;
        this.onVersionChange(latest);
        this.loadingVersions.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message);
        this.loadingVersions.set(false);
      },
    });
  }

  protected onVersionChange(version: number): void {
    this.selectedVersion.set(version);
    const kbId = this.selectedKbId();
    if (!kbId) return;
    this.kbService.getVersion(kbId, version).subscribe({
      next: (record) => this.boundDefinition.set(record.knowledgeBase),
      error: () => this.boundDefinition.set(null),
    });
  }

  protected factValue(name: string): string {
    return this.factValues()[name] ?? '';
  }

  protected setFactValue(name: string, value: string): void {
    this.factValues.update((map) => ({ ...map, [name]: value }));
  }

  protected submitInvestigation(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);

    this.investigationService
      .create({
        name: this.title().trim(),
        description: this.description().trim() || undefined,
        knowledgeBaseId: this.selectedKbId(),
        knowledgeBaseVersion: this.selectedVersion(),
      })
      .pipe(
        switchMap((created) => {
          const facts = this.enteredFacts();
          if (facts.length === 0) {
            return this.inferenceService.execute(created.id).pipe(
              catchError(() => of(null)),
              switchMap(() => of(created.id)),
            );
          }
          const addCalls = facts.map((item) => {
            let value: unknown = item.raw;
            if (item.field.inferredType === 'boolean' || item.raw === 'true' || item.raw === 'false') {
              value = item.raw === 'true';
            } else if (item.field.inferredType === 'number' && !Number.isNaN(Number(item.raw))) {
              value = Number(item.raw);
            }
            return this.factService.add(created.id, {
              name: item.name,
              value,
              verified: false,
              provenance: { source: 'learner-submission', sourceType: 'OBSERVATION', verified: false },
            });
          });
          return forkJoin(addCalls).pipe(
            switchMap(() => this.inferenceService.execute(created.id).pipe(catchError(() => of(null)))),
            switchMap(() => of(created.id)),
          );
        }),
      )
      .subscribe({
        next: (investigationId) => {
          this.submitting.set(false);
          this.notifications.success('Diagnosis complete', 'Your investigation results are ready.');
          void this.router.navigate(['/learner/investigations', investigationId]);
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.error.set(err.message || 'Could not submit investigation.');
        },
      });
  }
}
