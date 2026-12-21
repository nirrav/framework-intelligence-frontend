import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FieApiError } from '../../core/interceptors/api-error.interceptor';
import {
  KnowledgeBaseSummary,
  KnowledgeBaseVersionRecord,
  KnowledgeValidationIssueDetail,
} from '../../core/models/api.models';
import { KnowledgeBaseValidationResponse } from '../../core/models/auth.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import { extractIssueDetails, formatDateTime } from '../../core/utils/format.util';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-trainer-add-knowledge',
  imports: [FormsModule, RouterLink, StatusBadgeComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ updateKbId() ? 'Publish New Version' : 'Add Knowledge' }}</h1>
          <p class="page-subtitle">
            Upload a YAML or JSON knowledge base, validate it, and register it with FIE.
          </p>
        </div>
        <a class="btn btn-secondary" routerLink="/trainer/knowledge-bases">← Back to Knowledge Bases</a>
      </div>

      <div class="stepper-bar" aria-label="Add knowledge steps">
        <div class="step" [class.active]="step() === 1" [class.completed]="step() > 1">
          <span class="step-num">{{ step() > 1 ? '✓' : '1' }}</span> Upload
        </div>
        <div class="step" [class.active]="step() === 2" [class.completed]="step() > 2">
          <span class="step-num">{{ step() > 2 ? '✓' : '2' }}</span> Preview
        </div>
        <div class="step" [class.active]="step() === 3" [class.completed]="step() > 3">
          <span class="step-num">{{ step() > 3 ? '✓' : '3' }}</span> Validate
        </div>
        <div class="step" [class.active]="step() === 4" [class.completed]="step() > 4">
          <span class="step-num">{{ step() > 4 ? '✓' : '4' }}</span> Results
        </div>
        <div class="step" [class.active]="step() === 5" [class.completed]="!!savedRecord()">
          <span class="step-num">{{ savedRecord() ? '✓' : '5' }}</span> Register
        </div>
      </div>

      @if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      }

      @if (savedRecord(); as rec) {
        <div class="card">
          <div class="card-body">
            <app-status-badge label="Registered" tone="success" [dot]="true"></app-status-badge>
            <h2 class="card-title mt-3">{{ rec.knowledgeBase.name || rec.knowledgeBaseId }}</h2>
            <p class="text-secondary mt-2">
              Saved as version <strong>v{{ rec.versionNumber }}</strong> on {{ formatDateTime(rec.createdAt) }}.
              Includes {{ rec.knowledgeBase.components.length }} components,
              {{ rec.knowledgeBase.relationships.length }} relationships, and
              {{ rec.knowledgeBase.rules.length }} rules.
            </p>
            <div class="flex gap-2 mt-4 wrap">
              <a
                class="btn btn-primary"
                routerLink="/trainer/knowledge-explorer"
                [queryParams]="{ kb: rec.knowledgeBaseId, version: rec.versionNumber }"
              >
                Open in Explorer
              </a>
              <button type="button" class="btn btn-secondary" (click)="reset()">
                Add Another
              </button>
            </div>
          </div>
        </div>
      } @else {
        <!-- Step 1: Upload -->
        @if (step() === 1) {
          <div class="card">
            <div class="card-body">
              <h2 class="card-title">1. Upload YAML or JSON file</h2>
              <p class="text-secondary text-small mt-2">
                Select a knowledge base definition file to continue.
              </p>

              <div class="form-field mt-4" style="max-width: 460px">
                <label class="form-label" for="kbUploadFile">Knowledge base file (.yaml, .yml, .json)</label>
                <input
                  id="kbUploadFile"
                  type="file"
                  class="input"
                  accept=".yaml,.yml,.json"
                  (change)="onFileSelected($event)"
                />
              </div>

              <div class="flex gap-2 mt-4 wrap">
                <button type="button" class="btn btn-secondary" (click)="loadSample()" [disabled]="loadingSample()">
                  {{ loadingSample() ? 'Loading...' : 'Use sample (framework-config-kb.yaml)' }}
                </button>
              </div>

              <details class="mt-4">
                <summary class="text-small font-medium text-secondary" style="cursor: pointer">
                  Advanced options
                </summary>
                <div class="form-grid mt-3" style="max-width: 560px">
                  <div class="form-field">
                    <label class="form-label" for="advMode">Publish as new version of existing KB</label>
                    <select
                      id="advMode"
                      class="select"
                      [ngModel]="updateKbId()"
                      (ngModelChange)="updateKbId.set($event)"
                    >
                      <option value="">Register as a new knowledge base</option>
                      @for (kb of existingKbs(); track kb.id) {
                        <option [value]="kb.id">{{ kb.name || kb.id }} (current v{{ kb.currentVersion }})</option>
                      }
                    </select>
                  </div>
                  <div class="form-field">
                    <label class="form-label" for="advFormat">Format</label>
                    <select id="advFormat" class="select" [ngModel]="format()" (ngModelChange)="format.set($event)">
                      <option value="YAML">YAML</option>
                      <option value="JSON">JSON</option>
                    </select>
                  </div>
                </div>
              </details>
            </div>
          </div>
        }

        <!-- Step 2: Preview -->
        @if (step() === 2) {
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">2. Preview contents</h2>
                <p class="card-subtitle">{{ fileName() || 'Knowledge base content' }} · {{ format() }}</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" (click)="step.set(1)">Change file</button>
            </div>
            <div class="card-body">
              <pre class="preview-box">{{ content() }}</pre>

              <details class="mt-3">
                <summary class="text-small font-medium text-secondary" style="cursor: pointer">
                  Edit contents before validating
                </summary>
                <textarea
                  class="textarea code-editor mt-2"
                  rows="16"
                  [ngModel]="content()"
                  (ngModelChange)="content.set($event)"
                ></textarea>
              </details>

              <div class="flex justify-between mt-4 wrap gap-2">
                <button type="button" class="btn btn-secondary" (click)="step.set(1)">← Back</button>
                <button type="button" class="btn btn-primary" (click)="runValidation()">
                  Validate with Backend →
                </button>
              </div>
            </div>
          </div>
        }

        <!-- Step 3: Validating -->
        @if (step() === 3) {
          <div class="card">
            <div class="card-body flex items-center gap-3">
              <span class="spinner"></span>
              <span>Validating knowledge base definition with the Spring Boot backend...</span>
            </div>
          </div>
        }

        <!-- Step 4: Validation Results -->
        @if (step() === 4 && validationResult(); as res) {
          <div class="card">
            <div class="card-header">
              <div class="flex items-center gap-2 wrap">
                <h2 class="card-title">4. Validation Results</h2>
                <app-status-badge
                  [label]="res.valid ? 'Valid' : 'Invalid'"
                  [tone]="res.valid ? 'success' : 'danger'"
                  [dot]="true"
                ></app-status-badge>
              </div>
            </div>
            <div class="card-body">
              <div class="stats-grid mb-4">
                <div class="stat-card">
                  <span class="stat-label">Components</span>
                  <span class="stat-value">{{ res.componentsCount }}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Relationships</span>
                  <span class="stat-value">{{ res.relationshipsCount }}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Rules</span>
                  <span class="stat-value">{{ res.rulesCount }}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Verification</span>
                  <div class="mt-2">
                    <app-status-badge
                      [label]="res.verified ? 'Verified' : 'Unverified'"
                      [tone]="res.verified ? 'success' : 'warning'"
                    ></app-status-badge>
                  </div>
                </div>
              </div>

              @if (errorIssues().length > 0) {
                <div class="alert alert-danger mb-3">
                  <div>
                    <strong>{{ errorIssues().length }} validation error(s) found:</strong>
                    <ul class="mt-2" style="margin: 0; padding-left: 18px">
                      @for (issue of errorIssues(); track $index) {
                        <li>{{ issue.message }}</li>
                      }
                    </ul>
                  </div>
                </div>
              }

              @if (warningIssues().length > 0) {
                <div class="alert alert-warning mb-3">
                  <div>
                    <strong>{{ warningIssues().length }} warning(s):</strong>
                    <ul class="mt-2" style="margin: 0; padding-left: 18px">
                      @for (issue of warningIssues(); track $index) {
                        <li>{{ issue.message }}</li>
                      }
                    </ul>
                  </div>
                </div>
              }

              <div class="flex justify-between mt-4 wrap gap-2">
                <button type="button" class="btn btn-secondary" (click)="step.set(2)">← Back to Preview</button>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="!res.valid || submitting()"
                  (click)="registerKnowledgeBase()"
                >
                  @if (submitting()) {
                    <span class="spinner spinner-light"></span>
                    Registering...
                  } @else {
                    {{ updateKbId() ? 'Publish New Version' : 'Register Knowledge Base' }}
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
    .preview-box {
      background: #f8fafc;
      border: 1px solid var(--fie-border);
      border-radius: var(--fie-radius);
      padding: 14px 16px;
      font-size: 12.5px;
      line-height: 1.5;
      max-height: 360px;
      overflow: auto;
      margin: 0;
    }
    .mb-3 { margin-bottom: 12px; }
    .mb-4 { margin-bottom: 16px; }
  `,
})
export class TrainerAddKnowledgeComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  protected readonly step = signal<1 | 2 | 3 | 4 | 5>(1);
  protected readonly format = signal<'YAML' | 'JSON'>('YAML');
  protected readonly fileName = signal('');
  protected readonly content = signal('');
  protected readonly updateKbId = signal('');
  protected readonly existingKbs = signal<KnowledgeBaseSummary[]>([]);

  protected readonly loadingSample = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly validationResult = signal<KnowledgeBaseValidationResponse | null>(null);
  protected readonly errorIssues = signal<KnowledgeValidationIssueDetail[]>([]);
  protected readonly warningIssues = signal<KnowledgeValidationIssueDetail[]>([]);
  protected readonly savedRecord = signal<KnowledgeBaseVersionRecord | null>(null);

  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.kbService.listAll().subscribe({
      next: (list) => this.existingKbs.set(list),
      error: () => {},
    });
    const updateId = this.route.snapshot.queryParamMap.get('update');
    if (updateId) {
      this.updateKbId.set(updateId);
    }
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json')) {
      this.format.set('JSON');
    } else if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
      this.format.set('YAML');
    } else {
      this.notifications.warning('Unsupported file', 'Choose a .yaml, .yml, or .json file.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.content.set(typeof reader.result === 'string' ? reader.result : '');
      this.fileName.set(file.name);
      this.errorMessage.set(null);
      this.step.set(2);
    };
    reader.readAsText(file);
    input.value = '';
  }

  protected loadSample(): void {
    this.loadingSample.set(true);
    this.kbService.loadSampleYaml().subscribe({
      next: (yaml) => {
        this.format.set('YAML');
        this.fileName.set('framework-config-kb.yaml');
        this.content.set(yaml);
        this.loadingSample.set(false);
        this.errorMessage.set(null);
        this.step.set(2);
      },
      error: () => {
        this.loadingSample.set(false);
        this.errorMessage.set('Could not load bundled sample YAML file.');
      },
    });
  }

  protected runValidation(): void {
    this.errorMessage.set(null);
    this.step.set(3);
    this.kbService
      .validate({
        format: this.format(),
        content: this.content(),
        sourceName: this.fileName() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.validationResult.set(result);
          this.errorIssues.set(extractIssueDetails(result.errors));
          this.warningIssues.set(extractIssueDetails(result.warnings));
          this.step.set(4);
        },
        error: (err: unknown) => {
          this.step.set(2);
          this.errorMessage.set(err instanceof Error ? err.message : 'Validation failed.');
        },
      });
  }

  protected registerKnowledgeBase(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.errorMessage.set(null);

    const payload = {
      format: this.format(),
      content: this.content(),
      sourceName: this.fileName() || undefined,
    };

    const req$ = this.updateKbId()
      ? this.kbService.publishNewVersion(this.updateKbId(), payload)
      : this.kbService.register(payload);

    req$.subscribe({
      next: (record) => {
        this.savedRecord.set(record);
        this.submitting.set(false);
        this.step.set(5);
        this.notifications.success(
          this.updateKbId() ? 'Version published' : 'Knowledge base registered',
          `${record.knowledgeBaseId} saved as v${record.versionNumber}.`,
        );
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof FieApiError) {
          this.errorMessage.set(err.message);
          this.errorIssues.set(extractIssueDetails(err.details));
        } else {
          this.errorMessage.set(err instanceof Error ? err.message : 'Registration failed.');
        }
      },
    });
  }

  protected reset(): void {
    this.step.set(1);
    this.fileName.set('');
    this.content.set('');
    this.validationResult.set(null);
    this.errorIssues.set([]);
    this.warningIssues.set([]);
    this.savedRecord.set(null);
    this.errorMessage.set(null);
  }
}
