import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (open()) {
      <div class="modal-backdrop" role="dialog" aria-modal="true" (click)="cancelled.emit()">
        <div class="modal-panel" style="max-width: 460px" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3 class="card-title">{{ title() }}</h3>
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              (click)="cancelled.emit()"
              aria-label="Close dialog"
            >
              ×
            </button>
          </div>
          <div class="modal-body">
            <p class="text-secondary">{{ message() }}</p>
          </div>
          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy()"
              (click)="cancelled.emit()"
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-danger]="destructive()"
              [class.btn-primary]="!destructive()"
              [disabled]="busy()"
              (click)="confirmed.emit()"
            >
              @if (busy()) {
                <span class="spinner spinner-light"></span>
              }
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input.required<boolean>();
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input<string>('Confirm');
  readonly destructive = input<boolean>(false);
  readonly busy = input<boolean>(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
