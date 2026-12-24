import { Component, OnChanges, SimpleChanges, computed, input, output, signal } from '@angular/core';
import {
  ActionLogEntry,
  HypothesisConfig,
  ObservationOption,
  StructuredHypothesisState,
} from '../../models/debugsim.models';
import { HelpPopoverComponent } from '../shared/help-popover.component';

@Component({
  selector: 'app-ds-investigation-journal',
  imports: [HelpPopoverComponent],
  template: `
    <div class="ds-journal-grid">
      <section class="ds-card ds-journal-card">
        <div class="ds-card-head">
          <h2>Structured Hypothesis Evaluation</h2>
          <app-ds-help-popover topicId="hypothesis"></app-ds-help-popover>
        </div>

        <div class="ds-q-block">
          <h3>A. {{ hypothesisConfig().question }}</h3>
          <div class="ds-option-list">
            @for (opt of hypothesisConfig().options; track opt.id) {
              <label class="ds-check-row" [class.selected]="isOptionSelected(opt.id)">
                <input
                  type="checkbox"
                  [checked]="isOptionSelected(opt.id)"
                  (change)="toggleOption(opt.id)"
                />
                <span class="ds-opt-copy">
                  <strong>{{ opt.label }}</strong>
                  @if (opt.summary) {
                    <span class="ds-opt-sub">{{ opt.summary }}</span>
                  }
                </span>
              </label>
            } @empty {
              <div class="ds-muted">No hypothesis options configured for this scenario.</div>
            }
          </div>
        </div>

        <div class="ds-q-block">
          <h3>B. {{ hypothesisConfig().firstQuestion }}</h3>
          <div class="ds-option-list">
            @for (opt of hypothesisConfig().options; track opt.id) {
              <label class="ds-check-row" [class.selected]="priorityId() === opt.id">
                <input
                  type="radio"
                  name="ds-priority-hyp"
                  [value]="opt.id"
                  [checked]="priorityId() === opt.id"
                  (change)="priorityId.set(opt.id)"
                />
                <span class="ds-opt-copy">
                  <strong>{{ opt.label }}</strong>
                </span>
              </label>
            }
          </div>
        </div>

        <button
          type="button"
          class="ds-btn ds-btn-primary ds-eval-btn"
          [disabled]="evaluating() || (selectedIds().length === 0 && !priorityId())"
          (click)="onEvaluate()"
        >
          {{
            evaluating()
              ? 'Evaluating...'
              : hasEvaluated()
                ? 'Update & Evaluate Hypotheses'
                : 'Save & Evaluate Hypotheses'
          }}
        </button>
      </section>

      <div class="ds-journal-right">
        <section class="ds-card ds-journal-card">
          <h2>Hypothesis Diagnostic Status</h2>
          @if (structured().priorityFeedback) {
            <div class="ds-priority-note">{{ structured().priorityFeedback }}</div>
          }
          @if (structured().feedbackItems.length > 0) {
            <div class="ds-feedback-list">
              @for (fb of structured().feedbackItems; track fb.optionId) {
                <article class="ds-feedback-item">
                  <div class="ds-fb-head">
                    <strong>{{ fb.label }}</strong>
                    <div class="ds-fb-badges">
                      @if (structured().priorityOptionId === fb.optionId) {
                        <span class="ds-badge ds-badge-info">Investigate First</span>
                      }
                      <span
                        class="ds-badge"
                        [class.ds-badge-success]="fb.status === 'SUPPORTED'"
                        [class.ds-badge-error]="fb.status === 'CONTRADICTED'"
                        [class.ds-badge-warning]="fb.status === 'UNVERIFIED'"
                      >
                        {{ fb.status }}
                      </span>
                    </div>
                  </div>
                  <p>{{ fb.feedback }}</p>
                </article>
              }
            </div>
          } @else {
            <p class="ds-muted">
              Select hypotheses on the left and save to receive server-verified diagnostic feedback.
            </p>
          }
        </section>

        @if (observations().length > 0) {
          <section class="ds-card ds-journal-card">
            <h2>Structured Findings &amp; Observations</h2>
            <div class="ds-option-list">
              @for (obs of observations(); track obs.id) {
                <label
                  class="ds-check-row"
                  [class.selected]="isObservationSelected(obs.id)"
                >
                  <input
                    type="checkbox"
                    [checked]="isObservationSelected(obs.id)"
                    (change)="observationToggled.emit(obs.id)"
                  />
                  <span class="ds-opt-copy">
                    <span class="ds-obs-head">
                      <strong>{{ obs.label }}</strong>
                      @if (obs.category) {
                        <span class="ds-badge">{{ obs.category }}</span>
                      }
                    </span>
                    @if (obs.description) {
                      <span class="ds-opt-sub">{{ obs.description }}</span>
                    }
                  </span>
                </label>
              }
            </div>
          </section>
        }

        <section class="ds-card ds-journal-card">
          <h2>Recorded Investigation Activity (Automatic)</h2>
          <div class="ds-activity-badges">
            <span class="ds-badge ds-badge-info">
              Files opened: {{ openedFileCount() }}/{{ totalFileCount() }}
            </span>
            <span class="ds-badge ds-badge-success">
              Hidden evidence unlocked: {{ unlockedCount() }}
            </span>
            <span class="ds-badge">Actions logged: {{ actionLog().length }}</span>
          </div>
          @if (recentActions().length > 0) {
            <ul class="ds-action-list">
              @for (entry of recentActions(); track entry.id) {
                <li>
                  <span class="ds-badge">{{ entry.actionType }}</span>
                  <span>{{ entry.detail }}</span>
                </li>
              }
            </ul>
          } @else {
            <p class="ds-muted">No investigation actions recorded yet.</p>
          }
        </section>
      </div>
    </div>
  `,
  styles: `
    .ds-journal-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      align-items: start;
    }

    @media (max-width: 960px) {
      .ds-journal-grid {
        grid-template-columns: 1fr;
      }
    }

    .ds-journal-right {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .ds-journal-card {
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-card-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ds-journal-card h2 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #0d549b;
    }

    .ds-q-block h3 {
      margin: 0 0 8px;
      font-size: 13.5px;
      font-weight: 700;
      color: #111827;
    }

    .ds-option-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .ds-check-row {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 9px 11px;
      border-radius: 8px;
      border: 1px solid #e5e7eb;
      background: #fafafa;
      cursor: pointer;
    }

    .ds-check-row.selected {
      background: #eef5fc;
      border-color: #0d549b;
    }

    .ds-opt-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 13px;
      color: #111827;
    }

    .ds-opt-sub {
      font-size: 12px;
      color: #4b5563;
    }

    .ds-obs-head {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-eval-btn {
      align-self: flex-start;
    }

    .ds-priority-note {
      padding: 10px 12px;
      background: #f5f6f8;
      border-left: 3px solid #b0cb1f;
      border-radius: 6px;
      font-size: 13px;
      color: #111827;
    }

    .ds-feedback-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ds-feedback-item {
      padding: 11px 13px;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      background: #fafafa;
    }

    .ds-fb-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 4px;
      font-size: 13px;
    }

    .ds-fb-badges {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
    }

    .ds-feedback-item p {
      margin: 0;
      font-size: 12.5px;
      color: #374151;
    }

    .ds-activity-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-action-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12.5px;
      color: #374151;
    }

    .ds-action-list li {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ds-muted {
      color: #6b7280;
      font-size: 13px;
      margin: 0;
    }
  `,
})
export class InvestigationJournalComponent implements OnChanges {
  readonly hypothesisConfig = input.required<HypothesisConfig>();
  readonly observations = input<ObservationOption[]>([]);
  readonly structured = input.required<StructuredHypothesisState>();
  readonly actionLog = input<ActionLogEntry[]>([]);
  readonly openedFileCount = input<number>(0);
  readonly totalFileCount = input<number>(0);
  readonly unlockedCount = input<number>(0);
  readonly evaluating = input<boolean>(false);

  readonly evaluateHypotheses = output<{
    selectedOptionIds: string[];
    priorityOptionId: string;
    selectedObservationIds: string[];
  }>();
  readonly observationToggled = output<string>();

  protected readonly selectedIds = signal<string[]>([]);
  protected readonly priorityId = signal('');

  protected readonly hasEvaluated = computed(() => !!this.structured().evaluatedAt);
  protected readonly recentActions = computed(() => [...this.actionLog()].reverse().slice(0, 8));

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['structured']) {
      const s = this.structured();
      this.selectedIds.set([...(s.selectedOptionIds ?? [])]);
      this.priorityId.set(s.priorityOptionId ?? '');
    }
  }

  protected isOptionSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  protected toggleOption(id: string): void {
    this.selectedIds.update((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  protected isObservationSelected(id: string): boolean {
    return (this.structured().selectedObservationIds ?? []).includes(id);
  }

  protected onEvaluate(): void {
    if (this.evaluating()) return;
    this.evaluateHypotheses.emit({
      selectedOptionIds: this.selectedIds(),
      priorityOptionId: this.priorityId(),
      selectedObservationIds: this.structured().selectedObservationIds ?? [],
    });
  }
}
