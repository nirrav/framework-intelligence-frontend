import { Component, computed, input, output, signal } from '@angular/core';
import { TimelineEvent } from '../../models/debugsim.models';

@Component({
  selector: 'app-ds-incident-timeline',
  template: `
    <div class="ds-timeline ds-card">
      <div class="ds-tl-list" role="listbox" aria-label="Incident timeline events">
        @for (ev of events(); track ev.id) {
          <button
            type="button"
            class="ds-tl-item"
            role="option"
            [attr.aria-selected]="selectedEvent()?.id === ev.id"
            [class.active]="selectedEvent()?.id === ev.id"
            (click)="selectEvent(ev)"
          >
            <div class="ds-tl-top">
              <span class="ds-mono ds-tl-ts">{{ ev.timestamp }}</span>
              <span class="ds-badge">{{ ev.category }}</span>
              @if (isInspected(ev.id)) {
                <span class="ds-tl-check" title="Inspected">✓</span>
              }
            </div>
            <div class="ds-tl-title">
              {{ ev.title }}
              @if (ev.suspicious) {
                <span class="ds-badge ds-badge-warning">Anomaly</span>
              }
            </div>
          </button>
        }
      </div>

      <div class="ds-tl-detail">
        @if (selectedEvent(); as ev) {
          <div class="ds-tl-detail-head">
            <span class="ds-mono ds-tl-ts">{{ ev.timestamp }}</span>
            <span class="ds-badge">{{ ev.category }}</span>
            @if (ev.suspicious) {
              <span class="ds-badge ds-badge-warning">Correlated Anomaly</span>
            }
          </div>
          <h4>{{ ev.title }}</h4>
          <p>{{ ev.details }}</p>
          @if (ev.relatedEvidenceId) {
            <button
              type="button"
              class="ds-btn ds-btn-secondary ds-btn-sm"
              (click)="openEvidence.emit(ev.relatedEvidenceId)"
            >
              Open Related Evidence →
            </button>
          }
        } @else {
          <p class="ds-tl-empty">Select a timeline event to inspect details.</p>
        }
      </div>
    </div>
  `,
  styles: `
    .ds-timeline {
      display: grid;
      grid-template-columns: minmax(260px, 360px) minmax(0, 1fr);
      overflow: hidden;
    }

    @media (max-width: 820px) {
      .ds-timeline {
        grid-template-columns: 1fr;
      }
    }

    .ds-tl-list {
      border-right: 1px solid #e5e7eb;
      max-height: 290px;
      overflow-y: auto;
      background: #fafafa;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .ds-tl-item {
      width: 100%;
      text-align: left;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 9px 11px;
      cursor: pointer;
    }

    .ds-tl-item.active {
      border-color: #0d549b;
      background: #eef5fc;
    }

    .ds-tl-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
      flex-wrap: wrap;
    }

    .ds-tl-ts {
      font-size: 11.5px;
      color: #6b7280;
    }

    .ds-tl-check {
      margin-left: auto;
      color: #166534;
      font-weight: 700;
    }

    .ds-tl-title {
      font-size: 13px;
      font-weight: 600;
      color: #111827;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-tl-detail {
      padding: 16px 18px;
    }

    .ds-tl-detail-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }

    .ds-tl-detail h4 {
      margin: 0 0 8px;
      font-size: 16px;
      color: #111827;
    }

    .ds-tl-detail p {
      margin: 0 0 12px;
      color: #374151;
      font-size: 13.5px;
      line-height: 1.5;
    }

    .ds-tl-empty {
      color: #6b7280;
    }
  `,
})
export class IncidentTimelineComponent {
  readonly events = input.required<TimelineEvent[]>();
  readonly inspectedIds = input<string[]>([]);
  readonly eventInspected = output<string>();
  readonly openEvidence = output<string>();

  private readonly selectedId = signal<string | null>(null);

  protected readonly selectedEvent = computed<TimelineEvent | null>(() => {
    const list = this.events();
    if (list.length === 0) return null;
    return list.find((e) => e.id === this.selectedId()) ?? list[0];
  });

  protected selectEvent(ev: TimelineEvent): void {
    this.selectedId.set(ev.id);
    this.eventInspected.emit(ev.id);
  }

  protected isInspected(id: string): boolean {
    return this.inspectedIds().includes(id);
  }
}
