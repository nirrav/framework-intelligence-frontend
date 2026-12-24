import { Component, ElementRef, HostListener, inject, input, signal } from '@angular/core';
import { HELP_TOPICS, HelpTopicId } from '../../services/tour-definitions';

@Component({
  selector: 'app-ds-help-popover',
  template: `
    <span class="ds-help-wrap">
      <button
        type="button"
        class="ds-help-btn"
        [attr.aria-label]="'Help: ' + topic().title"
        [attr.aria-expanded]="open()"
        (click)="toggle($event)"
      >
        ?
      </button>
      @if (open()) {
        <div
          class="ds-help-popover"
          role="dialog"
          [attr.aria-label]="topic().title"
          (click)="$event.stopPropagation()"
        >
          <div class="ds-help-head">
            <strong>{{ topic().title }}</strong>
            <button
              type="button"
              class="ds-help-close"
              aria-label="Close help"
              (click)="open.set(false)"
            >
              ×
            </button>
          </div>
          <p class="ds-help-summary">{{ topic().summary }}</p>
          <ul class="ds-help-list">
            @for (b of topic().bullets; track b) {
              <li>{{ b }}</li>
            }
          </ul>
        </div>
      }
    </span>
  `,
  styles: `
    .ds-help-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
    }

    .ds-help-btn {
      width: 20px;
      height: 20px;
      border-radius: 999px;
      border: 1px solid var(--ds-navy-border, #bfd6ee);
      background: var(--ds-navy-soft, #eef5fc);
      color: var(--ds-navy, #0d549b);
      font-size: 11.5px;
      font-weight: 700;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .ds-help-btn:hover {
      background: #dbeafe;
    }

    .ds-help-popover {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      z-index: 950;
      width: min(320px, calc(100vw - 32px));
      background: #ffffff;
      border: 1px solid var(--ds-border-default, #d1d5db);
      border-top: 3px solid var(--ds-navy, #0d549b);
      border-radius: 10px;
      box-shadow: var(--ds-shadow-lg, 0 12px 32px rgba(15, 23, 42, 0.16));
      padding: 12px 14px;
      text-align: left;
      font-weight: 400;
      color: var(--ds-text, #111827);
    }

    .ds-help-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 13px;
      color: var(--ds-navy, #0d549b);
    }

    .ds-help-close {
      background: transparent;
      border: none;
      color: var(--ds-text-muted, #6b7280);
      font-size: 17px;
      line-height: 1;
      cursor: pointer;
      padding: 0 2px;
    }

    .ds-help-summary {
      margin: 0 0 8px;
      font-size: 12.5px;
      color: var(--ds-text-secondary, #374151);
      line-height: 1.45;
    }

    .ds-help-list {
      margin: 0;
      padding-left: 16px;
      font-size: 12px;
      color: var(--ds-text-secondary, #374151);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
  `,
})
export class HelpPopoverComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly topicId = input.required<HelpTopicId>();
  protected readonly open = signal(false);

  protected topic() {
    return HELP_TOPICS[this.topicId()];
  }

  protected toggle(event: MouseEvent): void {
    event.stopPropagation();
    this.open.update((v) => !v);
  }

  @HostListener('document:click', ['$event'])
  protected onOutsideClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) {
      this.open.set(false);
    }
  }
}
