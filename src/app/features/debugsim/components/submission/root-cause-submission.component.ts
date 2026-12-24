import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap, finalize } from 'rxjs/operators';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  RootCauseSubmission,
  SubmissionOptionsPayload,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { HelpPopoverComponent } from '../shared/help-popover.component';

@Component({
  selector: 'app-ds-root-cause-submission',
  imports: [FormsModule, HelpPopoverComponent],
  template: `
    @if (loading()) {
      <div class="ds-loading-row">
        <span class="ds-spinner"></span>
        <span>Preparing submission checklist...</span>
      </div>
    } @else if (data(); as d) {
      <div class="ds-sub-page">
        <header class="ds-sub-head ds-card">
          <div>
            <span class="ds-badge ds-badge-brand">
              {{ completedSections() }} / 6 sections completed
            </span>
            <h1>Root-Cause Submission — {{ d.scenarioTitle }}</h1>
          </div>
          <button type="button" class="ds-btn ds-btn-secondary" (click)="backToWorkspace()">
            ← Back to Investigation
          </button>
        </header>

        <section class="ds-carried ds-card">
          <div class="ds-carried-copy">
            <strong>Carried-Forward Hypotheses from My Findings:</strong>
            @if (carriedLabels().length > 0) {
              <div class="ds-carried-tags">
                @for (lbl of carriedLabels(); track lbl) {
                  <span class="ds-badge ds-badge-info">{{ lbl }}</span>
                }
                @if (carriedPriorityLabel(); as pl) {
                  <span class="ds-badge ds-badge-brand">Priority: {{ pl }}</span>
                }
              </div>
            } @else {
              <span class="ds-muted">No hypotheses recorded yet.</span>
            }
          </div>
          <button
            type="button"
            class="ds-btn ds-btn-secondary ds-btn-sm"
            (click)="goToFindings()"
          >
            {{ carriedLabels().length > 0 ? 'Modify in My Findings' : 'Complete in My Findings' }}
          </button>
        </section>

        <!-- Section 1: Root Cause -->
        <section class="ds-card ds-sec">
          <div class="ds-sec-head">
            <h2>1. Identify the Root Cause</h2>
            <app-ds-help-popover topicId="rootCause"></app-ds-help-popover>
          </div>
          <p class="ds-sec-prompt">{{ d.rootCausePrompt }}</p>
          <div class="ds-opt-list">
            @for (opt of d.rootCauseOptions; track opt.id) {
              <label class="ds-choice" [class.selected]="selectedRootCauseId() === opt.id">
                <input
                  type="radio"
                  name="rootCause"
                  [value]="opt.id"
                  [checked]="selectedRootCauseId() === opt.id"
                  (change)="selectedRootCauseId.set(opt.id)"
                />
                <span class="ds-choice-copy">
                  <strong>{{ opt.label }}</strong>
                  @if (opt.description) {
                    <span>{{ opt.description }}</span>
                  }
                </span>
              </label>
            }
          </div>
        </section>

        <!-- Section 2: Supporting Evidence -->
        <section class="ds-card ds-sec">
          <h2>2. Select the Supporting Evidence</h2>
          <div class="ds-opt-list">
            @for (ev of d.evidenceOptions; track ev.id) {
              <label class="ds-choice" [class.selected]="isEvidenceSelected(ev.id)">
                <input
                  type="checkbox"
                  [checked]="isEvidenceSelected(ev.id)"
                  (change)="toggleEvidence(ev.id)"
                />
                <span class="ds-choice-copy">
                  <span class="ds-ev-meta-row">
                    <strong>{{ ev.title || ev.label }}</strong>
                    <span class="ds-badge ds-badge-info">{{ ev.category }}</span>
                    @if (ev.sourceReference) {
                      <span class="ds-badge ds-mono">{{ ev.sourceReference }}</span>
                    }
                    @if (!ev.inspected) {
                      <span class="ds-badge ds-badge-warning">Not inspected yet</span>
                    }
                  </span>
                  @if (ev.shortDescription) {
                    <span>{{ ev.shortDescription }}</span>
                  }
                </span>
              </label>
            }
          </div>
        </section>

        <!-- Section 3: Edge Cases -->
        <section class="ds-card ds-sec">
          <h2>3. Consider Edge Cases</h2>
          @if (d.edgeCaseOptions.length > 0) {
            <div class="ds-opt-list">
              @for (opt of d.edgeCaseOptions; track opt.id) {
                <label class="ds-choice" [class.selected]="isEdgeSelected(opt.id)">
                  <input
                    type="checkbox"
                    [checked]="isEdgeSelected(opt.id)"
                    (change)="toggleEdge(opt.id)"
                  />
                  <span class="ds-choice-copy">
                    <strong>{{ opt.label }}</strong>
                    @if (opt.description) {
                      <span>{{ opt.description }}</span>
                    }
                  </span>
                </label>
              }
            </div>
          } @else {
            <p class="ds-muted">No edge case checklist items configured for this scenario.</p>
          }
        </section>

        <!-- Section 4: Resolution -->
        <section class="ds-card ds-sec">
          <h2>4. Propose a Resolution</h2>
          <div class="ds-opt-list">
            @for (opt of d.resolutionOptions; track opt.id) {
              <label class="ds-choice" [class.selected]="selectedResolutionId() === opt.id">
                <input
                  type="radio"
                  name="resolution"
                  [value]="opt.id"
                  [checked]="selectedResolutionId() === opt.id"
                  (change)="selectedResolutionId.set(opt.id)"
                />
                <span class="ds-choice-copy">
                  <strong>{{ opt.label }}</strong>
                  @if (opt.description) {
                    <span>{{ opt.description }}</span>
                  }
                </span>
              </label>
            }
          </div>
        </section>

        <!-- Section 5: Preventive Measures -->
        @if (d.preventionOptions.length > 0) {
          <section class="ds-card ds-sec">
            <h2>5. Preventive Measures</h2>
            <div class="ds-opt-list">
              @for (opt of d.preventionOptions; track opt.id) {
                <label class="ds-choice" [class.selected]="isPreventionSelected(opt.id)">
                  <input
                    type="checkbox"
                    [checked]="isPreventionSelected(opt.id)"
                    (change)="togglePrevention(opt.id)"
                  />
                  <span class="ds-choice-copy">
                    <strong>{{ opt.label }}</strong>
                    @if (opt.description) {
                      <span>{{ opt.description }}</span>
                    }
                  </span>
                </label>
              }
            </div>
          </section>
        }

        <!-- Section 6: Written Summary -->
        <section class="ds-card ds-sec">
          <h2>{{ d.preventionOptions.length > 0 ? '6' : '5' }}. Your Final Investigation Summary</h2>
          <div class="ds-guidance">
            <strong>Suggested points to cover (5 marks):</strong>
            <ul>
              <li>Exact root cause explanation</li>
              <li>Technical evidence that confirmed it</li>
              <li>Precise source file, method, or line reference</li>
              <li>Accurate technical terminology</li>
              <li>Recommended fix and long-term prevention</li>
            </ul>
          </div>
          <textarea
            class="ds-textarea ds-summary-input"
            placeholder="Write your concise root-cause investigation summary (at least 15 characters)..."
            aria-label="Final Investigation Summary"
            [ngModel]="finalSummary()"
            (ngModelChange)="finalSummary.set($event)"
          ></textarea>
          <div class="ds-char-hint">{{ finalSummary().trim().length }} characters</div>
        </section>

        <!-- Final Review Card -->
        <section class="ds-card ds-review">
          <h2>Final Review</h2>
          <div class="ds-review-grid">
            <div><strong>Root Cause:</strong> {{ selectedRootCauseId() ? 'Selected' : 'Missing (required)' }}</div>
            <div><strong>Supporting Evidence:</strong> {{ selectedEvidenceIds().length }} selected (min 1)</div>
            <div><strong>Edge Cases:</strong> {{ selectedEdgeCaseIds().length }} selected</div>
            <div><strong>Resolution:</strong> {{ selectedResolutionId() ? 'Selected' : 'Missing (required)' }}</div>
            <div><strong>Prevention:</strong> {{ selectedPreventionIds().length }} selected</div>
            <div><strong>Summary:</strong> {{ finalSummary().trim().length >= 15 ? 'Ready' : 'Min 15 chars required' }}</div>
          </div>

          @if (!canSubmit()) {
            <div class="ds-alert ds-alert-warning">
              Please select a Root Cause, at least 1 Supporting Evidence item, a Resolution, and write a Summary of at least 15 characters before submitting.
            </div>
          }

          <div class="ds-review-actions">
            <button type="button" class="ds-btn ds-btn-secondary" (click)="backToWorkspace()">
              Back to Investigation
            </button>
            <button
              type="button"
              class="ds-btn ds-btn-primary ds-btn-lg"
              [disabled]="!canSubmit() || submitting()"
              (click)="triggerSubmit()"
            >
              {{ submitting() ? 'EVALUATING...' : 'SUBMIT INVESTIGATION' }}
            </button>
          </div>
        </section>
      </div>
    } @else {
      <div class="ds-alert ds-alert-error">Unable to load submission options.</div>
    }
  `,
  styles: `
    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-sub-page {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 980px;
      margin: 0 auto;
    }

    .ds-sub-head {
      padding: 18px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      border-left: 5px solid #0d549b;
    }

    .ds-sub-head h1 {
      margin: 6px 0 0;
      font-size: 21px;
      font-weight: 800;
      color: #111827;
    }

    .ds-carried {
      padding: 14px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: #f5f6f8;
    }

    .ds-carried-copy {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
    }

    .ds-carried-tags {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-sec {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ds-sec-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ds-sec h2 {
      margin: 0;
      font-size: 16.5px;
      font-weight: 700;
      color: #0d549b;
    }

    .ds-sec-prompt {
      margin: 0;
      font-size: 13.5px;
      color: #374151;
    }

    .ds-opt-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .ds-choice {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 11px 13px;
      border-radius: 8px;
      border: 1px solid #e5e7eb;
      background: #fafafa;
      cursor: pointer;
    }

    .ds-choice.selected {
      background: #eef5fc;
      border-color: #0d549b;
    }

    .ds-choice-copy {
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 13px;
      color: #374151;
    }

    .ds-choice-copy strong {
      color: #111827;
    }

    .ds-ev-meta-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-guidance {
      padding: 12px 14px;
      background: #f5f6f8;
      border-left: 3px solid #b0cb1f;
      border-radius: 6px;
      font-size: 12.5px;
      color: #374151;
    }

    .ds-guidance ul {
      margin: 6px 0 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .ds-summary-input {
      min-height: 130px;
    }

    .ds-char-hint {
      font-size: 12px;
      color: #6b7280;
      text-align: right;
    }

    .ds-review {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      border-top: 4px solid #b0cb1f;
    }

    .ds-review h2 {
      margin: 0;
      font-size: 16.5px;
      color: #0d549b;
    }

    .ds-review-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 8px 16px;
      font-size: 13px;
      color: #374151;
    }

    .ds-review-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-muted {
      color: #6b7280;
      font-size: 13px;
      margin: 0;
    }
  `,
})
export class RootCauseSubmissionComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly data = signal<SubmissionOptionsPayload | null>(null);

  protected readonly selectedRootCauseId = signal('');
  protected readonly selectedEvidenceIds = signal<string[]>([]);
  protected readonly selectedEdgeCaseIds = signal<string[]>([]);
  protected readonly selectedResolutionId = signal('');
  protected readonly selectedPreventionIds = signal<string[]>([]);
  protected readonly finalSummary = signal('');

  private scenarioId = '';
  private isPreview = false;
  private readonly submit$ = new Subject<RootCauseSubmission>();
  private readonly subs = new Subscription();

  protected readonly carriedLabels = computed(() => {
    const d = this.data();
    if (!d) return [];
    const byId = new Map(d.hypothesisOptions.map((o) => [o.id, o.label]));
    return (d.carriedHypotheses?.selectedOptionIds ?? []).map((id) => byId.get(id) ?? id);
  });

  protected readonly carriedPriorityLabel = computed(() => {
    const d = this.data();
    const pid = d?.carriedHypotheses?.priorityOptionId;
    if (!d || !pid) return null;
    return d.hypothesisOptions.find((o) => o.id === pid)?.label ?? pid;
  });

  protected readonly completedSections = computed(() => {
    let count = 0;
    if (this.selectedRootCauseId()) count++;
    if (this.selectedEvidenceIds().length > 0) count++;
    if (this.selectedEdgeCaseIds().length > 0) count++;
    if (this.selectedResolutionId()) count++;
    if (this.selectedPreventionIds().length > 0) count++;
    if (this.finalSummary().trim().length >= 15) count++;
    return count;
  });

  protected readonly canSubmit = computed(
    () =>
      !!this.selectedRootCauseId() &&
      !!this.selectedResolutionId() &&
      this.selectedEvidenceIds().length > 0 &&
      this.finalSummary().trim().length >= 15,
  );

  ngOnInit(): void {
    this.subs.add(
      this.submit$
        .pipe(
          exhaustMap((payload) => {
            this.submitting.set(true);
            return this.api.submit(this.scenarioId, payload, this.isPreview).pipe(
              finalize(() => this.submitting.set(false)),
            );
          }),
        )
        .subscribe({
          next: () => {
            this.notifications.success(
              'Investigation submitted',
              'Your evaluation report is ready.',
            );
            void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'report'], {
              queryParams: this.isPreview ? { preview: 'true' } : undefined,
            });
          },
          error: (err) => {
            this.notifications.error('Submission failed', err?.message ?? 'Please try again.');
          },
        }),
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.scenarioId = params.get('id') ?? '';
        this.isPreview = this.route.snapshot.queryParamMap.get('preview') === 'true';
        this.loadOptions();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected isEvidenceSelected(id: string): boolean {
    return this.selectedEvidenceIds().includes(id);
  }

  protected toggleEvidence(id: string): void {
    this.selectedEvidenceIds.update((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  protected isEdgeSelected(id: string): boolean {
    return this.selectedEdgeCaseIds().includes(id);
  }

  protected toggleEdge(id: string): void {
    this.selectedEdgeCaseIds.update((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  protected isPreventionSelected(id: string): boolean {
    return this.selectedPreventionIds().includes(id);
  }

  protected togglePrevention(id: string): void {
    this.selectedPreventionIds.update((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  protected triggerSubmit(): void {
    if (!this.canSubmit() || this.submitting()) return;
    const carried = this.data()?.carriedHypotheses;
    this.submit$.next({
      selectedRootCauseId: this.selectedRootCauseId(),
      supportingEvidenceIds: this.selectedEvidenceIds(),
      selectedEdgeCaseIds: this.selectedEdgeCaseIds(),
      selectedResolutionId: this.selectedResolutionId(),
      selectedPreventionIds: this.selectedPreventionIds(),
      finalSummary: this.finalSummary().trim(),
      carriedHypothesisIds: carried?.selectedOptionIds ?? [],
      carriedPriorityHypothesisId: carried?.priorityOptionId ?? '',
    });
  }

  protected backToWorkspace(): void {
    void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'workspace'], {
      queryParams: this.isPreview ? { preview: 'true' } : undefined,
    });
  }

  protected goToFindings(): void {
    void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'workspace'], {
      queryParams: this.isPreview ? { tab: 'FINDINGS', preview: 'true' } : { tab: 'FINDINGS' },
    });
  }

  private loadOptions(): void {
    this.loading.set(true);
    this.api.getSubmissionOptions(this.scenarioId, this.isPreview).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
        this.state.setHeaderContext({
          backTarget: ['/debugsim/scenarios', this.scenarioId, 'workspace'],
          breadcrumbIndex: 3,
          scenarioId: this.scenarioId,
          previewMode: this.isPreview,
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Unable to load submission', err?.message ?? 'Start the investigation first.');
      },
    });
  }
}
