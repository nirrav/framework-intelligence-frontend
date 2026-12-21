import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loading-state',
  template: `
    <div class="loading-box" [class.compact]="compact()">
      <span class="spinner"></span>
      <span>{{ message() }}</span>
    </div>
  `,
  styles: `
    .loading-box {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 40px 20px;
      color: var(--fie-text-secondary);
      font-size: 13.5px;
    }

    .loading-box.compact {
      padding: 18px 16px;
    }
  `,
})
export class LoadingStateComponent {
  readonly message = input<string>('Loading...');
  readonly compact = input<boolean>(false);
}
