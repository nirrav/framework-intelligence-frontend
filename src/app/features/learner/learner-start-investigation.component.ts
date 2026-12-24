import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { Investigation } from '../../core/models/api.models';
import { InferenceService } from '../../core/services/inference.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { NotificationService } from '../../core/services/notification.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';

interface ContextReferenceOption {
  knowledgeBaseId: string;
  knowledgeBaseVersion: number;
  label: string;
}

@Component({
  selector: 'app-learner-start-investigation',
  imports: [FormsModule, RouterLink, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Start Investigation</h1>
          <p class="page-subtitle">
            Practice hands-on troubleshooting in DebugSim Lab or open a retained investigation context.
          </p>
        </div>
        <a class="btn btn-secondary" routerLink="/learner/dashboard">← Back</a>
      </div>

      <section class="card debugsim-cta">
        <div class="card-body flex items-center justify-between gap-4 wrap">
          <div>
            <h2 class="card-title">Guided Debugging in DebugSim Lab</h2>
            <p class="text-secondary text-small mt-2">
              Investigate real-world scenarios across tracks with logs, code inspection, evidence unlocking,
              a hint-based AI mentor, root-cause submission, scoring, and evaluation reports.
            </p>
          </div>
          <a class="btn btn-primary btn-lg" routerLink="/debugsim">Launch DebugSim Lab</a>
        </div>
      </section>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="card">
          <app-loading-state message="Checking available investigation contexts..."></app-loading-state>
        </div>
      } @else if (referenceOptions().length === 0) {
        <div class="card">
          <app-empty-state
            icon="◈"
            title="No legacy investigation contexts available"
            message="Legacy knowledge-base management has been retired. Use DebugSim Lab to start a new guided investigation."
          >
            <a class="btn btn-primary" routerLink="/debugsim">Go to DebugSim Lab</a>
          </app-empty-state>
        </div>
      } @else {
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">New Retained Investigation Context</h2>
              <p class="card-subtitle">
                Create an investigation record referencing an existing server-side rule context.
              </p>
            </div>
          </div>
          <form class="card-body form-grid" (ngSubmit)="submitInvestigation()">
            <div class="form-field form-field-full">
              <label class="form-label" for="refSel">Available Context</label>
              <select
                id="refSel"
                class="select"
                name="selectedRefKey"
                [ngModel]="selectedRefKey()"
                (ngModelChange)="selectedRefKey.set($event)"
              >
                @for (opt of referenceOptions(); track opt.knowledgeBaseId + ':' + opt.knowledgeBaseVersion) {
                  <option [value]="opt.knowledgeBaseId + ':' + opt.knowledgeBaseVersion">
                    {{ opt.label }}
                  </option>
                }
              </select>
            </div>

            <div class="form-field form-field-full">
              <label class="form-label" for="invTitle">
                Investigation title <span class="required">*</span>
              </label>
              <input
                id="invTitle"
                type="text"
                class="input"
                name="title"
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
                name="description"
                placeholder="Briefly describe what you noticed."
                [ngModel]="description()"
                (ngModelChange)="description.set($event)"
              ></textarea>
            </div>

            <div class="form-field-full flex justify-end gap-2">
              <a class="btn btn-secondary" routerLink="/learner/investigations">View Existing</a>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="submitting() || !title().trim() || !selectedOption()"
              >
                {{ submitting() ? 'Creating...' : 'Create & Run Diagnosis' }}
              </button>
            </div>
          </form>
        </section>
      }
    </div>
  `,
  styles: `
    .debugsim-cta {
      border-left: 4px solid var(--fie-primary);
    }
  `,
})
export class LearnerStartInvestigationComponent implements OnInit {
  private readonly investigationService = inject(InvestigationService);
  private readonly inferenceService = inject(InferenceService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly existingInvestigations = signal<Investigation[]>([]);
  protected readonly selectedRefKey = signal('');
  protected readonly title = signal('');
  protected readonly description = signal('');

  protected readonly referenceOptions = computed<ContextReferenceOption[]>(() => {
    const seen = new Set<string>();
    const options: ContextReferenceOption[] = [];
    for (const inv of this.existingInvestigations()) {
      const key = `${inv.knowledgeBaseId}:${inv.knowledgeBaseVersion}`;
      if (!seen.has(key)) {
        seen.add(key);
        options.push({
          knowledgeBaseId: inv.knowledgeBaseId,
          knowledgeBaseVersion: inv.knowledgeBaseVersion,
          label: `${inv.knowledgeBaseId} (v${inv.knowledgeBaseVersion})`,
        });
      }
    }
    return options;
  });

  protected readonly selectedOption = computed<ContextReferenceOption | null>(() => {
    const key = this.selectedRefKey();
    return (
      this.referenceOptions().find(
        (opt) => `${opt.knowledgeBaseId}:${opt.knowledgeBaseVersion}` === key,
      ) ?? null
    );
  });

  ngOnInit(): void {
    this.investigationService.listAll().subscribe({
      next: (list) => {
        this.existingInvestigations.set(list);
        const first = this.referenceOptions()[0];
        if (first) {
          this.selectedRefKey.set(`${first.knowledgeBaseId}:${first.knowledgeBaseVersion}`);
        }
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load existing investigation contexts.');
        this.loading.set(false);
      },
    });
  }

  protected submitInvestigation(): void {
    const opt = this.selectedOption();
    if (!opt || this.submitting() || !this.title().trim()) return;
    this.submitting.set(true);
    this.error.set(null);

    this.investigationService
      .create({
        name: this.title().trim(),
        description: this.description().trim() || undefined,
        knowledgeBaseId: opt.knowledgeBaseId,
        knowledgeBaseVersion: opt.knowledgeBaseVersion,
      })
      .pipe(
        switchMap((created) =>
          this.inferenceService.execute(created.id).pipe(
            catchError(() => of(null)),
            switchMap(() => of(created.id)),
          ),
        ),
      )
      .subscribe({
        next: (investigationId) => {
          this.submitting.set(false);
          this.notifications.success('Investigation created', 'Your investigation results are ready.');
          void this.router.navigate(['/learner/investigations', investigationId]);
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.error.set(err.message || 'Could not create investigation.');
        },
      });
  }
}
