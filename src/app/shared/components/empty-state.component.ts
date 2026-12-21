import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="empty-state">
      <div class="empty-icon" aria-hidden="true">{{ icon() }}</div>
      <h3 class="empty-title">{{ title() }}</h3>
      <p class="empty-message">{{ message() }}</p>
      <div class="empty-actions">
        <ng-content></ng-content>
      </div>
    </div>
  `,
  styles: `
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 40px 24px;
      gap: 8px;
    }

    .empty-icon {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: var(--fie-neutral-bg);
      border: 1px solid var(--fie-border);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      color: var(--fie-text-muted);
      margin-bottom: 4px;
    }

    .empty-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--fie-text);
    }

    .empty-message {
      font-size: 13px;
      color: var(--fie-text-secondary);
      max-width: 440px;
    }

    .empty-actions {
      margin-top: 8px;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
    }
  `,
})
export class EmptyStateComponent {
  readonly icon = input<string>('◇');
  readonly title = input.required<string>();
  readonly message = input.required<string>();
}
