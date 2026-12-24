import { Component, OnDestroy, computed, input, output, signal } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap } from 'rxjs/operators';
import { EvidenceViewItem, TimelineEvent } from '../../models/debugsim.models';
import { HelpPopoverComponent } from '../shared/help-popover.component';
import { IncidentTimelineComponent } from './incident-timeline.component';

@Component({
  selector: 'app-ds-evidence-explorer',
  imports: [HelpPopoverComponent, IncidentTimelineComponent],
  template: `
    <div class="ds-ev-wrap">
      <div class="ds-ev-head ds-card">
        <div class="ds-ev-head-left">
          <span>
            Review discovered evidence below or run diagnostics to unlock hidden clues.
          </span>
          <app-ds-help-popover topicId="evidence"></app-ds-help-popover>
        </div>
        @if (timeline().length > 0) {
          <button
            type="button"
            class="ds-btn ds-btn-secondary ds-btn-sm"
            (click)="timelineOpen.update((v) => !v)"
          >
            {{ timelineOpen() ? 'Hide Timeline' : 'Incident Timeline (' + timeline().length + ')' }}
          </button>
        }
      </div>

      @if (timelineOpen() && timeline().length > 0) {
        <app-ds-incident-timeline
          [events]="timeline()"
          [inspectedIds]="inspectedTimelineIds()"
          (eventInspected)="timelineInspected.emit($event)"
          (openEvidence)="jumpToEvidence($event)"
        ></app-ds-incident-timeline>
      }

      <div class="ds-ev-split">
        <div class="ds-ev-col">
          <section class="ds-ev-group">
            <h3>Discovered Evidence ({{ discoveredEvidence().length }})</h3>
            <div class="ds-ev-cards">
              @for (item of discoveredEvidence(); track item.id) {
                <button
                  type="button"
                  class="ds-ev-card ds-card"
                  [class.active]="selectedEvidence()?.id === item.id"
                  (click)="selectEvidence(item)"
                >
                  <div class="ds-ev-card-top">
                    <span class="ds-badge ds-badge-info">{{ item.category }}</span>
                    @if (isInspected(item.id)) {
                      <span class="ds-badge ds-badge-success">✓ Reviewed</span>
                    }
                  </div>
                  <strong class="ds-ev-card-title">{{ item.title }}</strong>
                  @if (item.summary) {
                    <span class="ds-ev-card-sum">{{ item.summary }}</span>
                  }
                </button>
              } @empty {
                <div class="ds-alert ds-alert-info">No discovered evidence yet.</div>
              }
            </div>
          </section>

          @if (lockedEvidence().length > 0) {
            <section class="ds-ev-group">
              <h3>Additional Diagnostic Clues ({{ lockedEvidence().length }} locked)</h3>
              <div class="ds-ev-cards">
                @for (item of lockedEvidence(); track item.id) {
                  <div class="ds-locked-card ds-card">
                    <div class="ds-ev-card-top">
                      <span class="ds-badge">{{ item.category }}</span>
                      <span class="ds-badge ds-badge-warning">Locked</span>
                    </div>
                    <strong class="ds-ev-card-title">
                      {{ item.unlockActionLabel || item.title }}
                    </strong>
                    <button
                      type="button"
                      class="ds-btn ds-btn-primary ds-btn-sm"
                      [disabled]="unlockingId() === item.id"
                      (click)="requestUnlock(item.id)"
                    >
                      {{
                        unlockingId() === item.id
                          ? 'Running Diagnostic...'
                          : 'Run Diagnostic & Unlock Evidence'
                      }}
                    </button>
                  </div>
                }
              </div>
            </section>
          }
        </div>

        <aside class="ds-ev-detail ds-card">
          @if (selectedEvidence(); as ev) {
            <div class="ds-ev-detail-top">
              <span class="ds-badge ds-badge-info">{{ ev.category }}</span>
              @if (ev.timestamp) {
                <span class="ds-mono ds-ev-ts">{{ ev.timestamp }}</span>
              }
            </div>
            <h3>{{ ev.title }}</h3>
            @if (ev.summary) {
              <p class="ds-ev-summary">{{ ev.summary }}</p>
            }
            @if (ev.details) {
              <pre class="ds-ev-details ds-mono">{{ ev.details }}</pre>
            }
          } @else {
            <div class="ds-ev-empty">
              Select a discovered evidence item on the left to inspect its full diagnostic output.
            </div>
          }
        </aside>
      </div>
    </div>
  `,
  styles: `
    .ds-ev-wrap {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-ev-head {
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: #f5f6f8;
      font-size: 13px;
      color: #374151;
    }

    .ds-ev-head-left {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-ev-split {
      display: grid;
      grid-template-columns: minmax(290px, 420px) minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }

    @media (max-width: 900px) {
      .ds-ev-split {
        grid-template-columns: 1fr;
      }
    }

    .ds-ev-col {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .ds-ev-group h3 {
      margin: 0 0 8px;
      font-size: 14px;
      font-weight: 700;
      color: #111827;
    }

    .ds-ev-cards {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .ds-ev-card {
      width: 100%;
      text-align: left;
      padding: 12px 14px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-width: 2px;
    }

    .ds-ev-card.active {
      border-color: #0d549b;
      background: #f8fbff;
    }

    .ds-locked-card {
      padding: 12px 14px;
      background: #fafafa;
      border-style: dashed;
      border-color: #9ca3af;
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }

    .ds-ev-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      width: 100%;
      flex-wrap: wrap;
    }

    .ds-ev-card-title {
      font-size: 13.5px;
      color: #111827;
    }

    .ds-ev-card-sum {
      font-size: 12.5px;
      color: #4b5563;
    }

    .ds-ev-detail {
      padding: 20px;
      min-height: 260px;
    }

    .ds-ev-detail-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }

    .ds-ev-ts {
      font-size: 12px;
      color: #6b7280;
    }

    .ds-ev-detail h3 {
      margin: 0 0 8px;
      font-size: 18px;
      color: #0d549b;
    }

    .ds-ev-summary {
      margin: 0 0 14px;
      font-size: 14px;
      color: #374151;
    }

    .ds-ev-details {
      margin: 0;
      padding: 14px;
      background: #f5f6f8;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      font-size: 12.5px;
      line-height: 1.55;
      white-space: pre-wrap;
      overflow-x: auto;
      color: #111827;
    }

    .ds-ev-empty {
      color: #6b7280;
      padding: 24px 0;
      text-align: center;
    }
  `,
})
export class EvidenceExplorerComponent implements OnDestroy {
  readonly evidence = input.required<EvidenceViewItem[]>();
  readonly timeline = input<TimelineEvent[]>([]);
  readonly inspectedEvidenceIds = input<string[]>([]);
  readonly inspectedTimelineIds = input<string[]>([]);
  readonly unlockingId = input<string | null>(null);

  readonly inspectEvidence = output<string>();
  readonly unlockEvidence = output<string>();
  readonly timelineInspected = output<string>();

  protected readonly timelineOpen = signal(false);
  private readonly selectedId = signal<string | null>(null);
  private readonly unlockClick$ = new Subject<string>();
  private readonly sub: Subscription;

  protected readonly discoveredEvidence = computed(() =>
    this.evidence().filter((e) => !e.locked),
  );

  protected readonly lockedEvidence = computed(() =>
    this.evidence().filter((e) => e.locked),
  );

  protected readonly selectedEvidence = computed<EvidenceViewItem | null>(() => {
    const unlocked = this.discoveredEvidence();
    if (unlocked.length === 0) return null;
    return unlocked.find((e) => e.id === this.selectedId()) ?? unlocked[0];
  });

  constructor() {
    this.sub = this.unlockClick$
      .pipe(
        exhaustMap(async (id) => {
          this.unlockEvidence.emit(id);
          return id;
        }),
      )
      .subscribe();
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  protected selectEvidence(item: EvidenceViewItem): void {
    this.selectedId.set(item.id);
    this.inspectEvidence.emit(item.id);
  }

  protected requestUnlock(id: string): void {
    if (this.unlockingId()) return;
    this.selectedId.set(id);
    this.unlockClick$.next(id);
  }

  protected jumpToEvidence(id: string): void {
    const found = this.discoveredEvidence().find((e) => e.id === id);
    if (found) {
      this.selectEvidence(found);
    }
  }

  protected isInspected(id: string): boolean {
    return this.inspectedEvidenceIds().includes(id);
  }
}
