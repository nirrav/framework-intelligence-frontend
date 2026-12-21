import { Component, input } from '@angular/core';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

@Component({
  selector: 'app-status-badge',
  template: `
    <span class="badge" [class]="'badge badge-' + tone()">
      @if (dot()) {
        <span class="badge-dot"></span>
      }
      {{ label() }}
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1.45;
      border: 1px solid transparent;
      white-space: nowrap;
    }

    .badge-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }

    .badge-success {
      background: var(--fie-success-bg);
      color: var(--fie-success-text);
      border-color: var(--fie-success-border);
    }

    .badge-warning {
      background: var(--fie-warning-bg);
      color: var(--fie-warning-text);
      border-color: var(--fie-warning-border);
    }

    .badge-danger {
      background: var(--fie-danger-bg);
      color: var(--fie-danger-text);
      border-color: var(--fie-danger-border);
    }

    .badge-info {
      background: var(--fie-info-bg);
      color: var(--fie-info-text);
      border-color: var(--fie-info-border);
    }

    .badge-primary {
      background: var(--fie-primary-soft);
      color: var(--fie-primary);
      border-color: var(--fie-primary-border);
    }

    .badge-neutral {
      background: var(--fie-neutral-bg);
      color: var(--fie-neutral-text);
      border-color: var(--fie-neutral-border);
    }
  `,
})
export class StatusBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<BadgeTone>('neutral');
  readonly dot = input<boolean>(false);
}
