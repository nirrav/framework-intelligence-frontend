import { Component, inject } from '@angular/core';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of notifications.messages(); track toast.id) {
        <div class="toast" [class]="'toast toast-' + toast.kind" role="status">
          <div class="toast-content">
            <div class="toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="toast-message">{{ toast.message }}</div>
            }
          </div>
          <button
            type="button"
            class="toast-close"
            (click)="notifications.dismiss(toast.id)"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 1200;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 390px;
      width: calc(100% - 40px);
      pointer-events: none;
    }

    .toast {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--fie-radius);
      background: var(--fie-surface);
      border: 1px solid var(--fie-border);
      border-left-width: 4px;
      box-shadow: var(--fie-shadow-lg);
    }

    .toast-success {
      border-left-color: var(--fie-success);
    }

    .toast-error {
      border-left-color: var(--fie-danger);
    }

    .toast-warning {
      border-left-color: var(--fie-warning);
    }

    .toast-info {
      border-left-color: var(--fie-info);
    }

    .toast-content {
      min-width: 0;
    }

    .toast-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--fie-text);
    }

    .toast-message {
      font-size: 12.5px;
      color: var(--fie-text-secondary);
      margin-top: 2px;
      word-break: break-word;
    }

    .toast-close {
      background: transparent;
      border: none;
      color: var(--fie-text-muted);
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      padding: 0 2px;
    }

    .toast-close:hover {
      color: var(--fie-text);
    }
  `,
})
export class ToastContainerComponent {
  protected readonly notifications = inject(NotificationService);
}
