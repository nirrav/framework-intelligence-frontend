import {
  AfterViewChecked,
  Component,
  ElementRef,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MentorActionType, MentorMessage } from '../../models/debugsim.models';

interface FormattedSegment {
  text: string;
  bold: boolean;
}

@Component({
  selector: 'app-ds-ai-mentor-drawer',
  imports: [FormsModule],
  template: `
    @if (open()) {
      <div class="ds-drawer-backdrop" (click)="close.emit()"></div>
      <aside
        class="ds-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Investigation Mentor"
        (click)="$event.stopPropagation()"
      >
        <header class="ds-drawer-head">
          <div class="ds-drawer-title">
            <strong>Investigation Mentor</strong>
            <span class="ds-badge ds-badge-brand">
              Hints: {{ revealedHintLevel() }}/{{ totalHintCount() || 4 }}
            </span>
          </div>
          <button type="button" class="ds-btn ds-btn-ghost ds-btn-sm" (click)="close.emit()">
            Close
          </button>
        </header>

        <div class="ds-chips">
          <button type="button" class="ds-chip" [disabled]="busy()" (click)="sendAction('ASK_HINT', 'Give me a hint')">
            Give me a hint
          </button>
          <button type="button" class="ds-chip" [disabled]="busy()" (click)="sendAction('EXPLAIN_ERROR', 'Explain this error')">
            Explain this error
          </button>
          <button type="button" class="ds-chip" [disabled]="busy()" (click)="sendAction('WHAT_NEXT', 'What should I investigate next?')">
            What should I investigate next?
          </button>
          <button type="button" class="ds-chip" [disabled]="busy()" (click)="sendAction('CHALLENGE_HYPOTHESIS', 'Review my findings')">
            Review my findings
          </button>
        </div>

        @if (activeTopicLabel()) {
          <div class="ds-topic-bar">
            <span>Context topic: <strong>{{ activeTopicLabel() }}</strong></span>
            <button
              type="button"
              class="ds-btn ds-btn-ghost ds-btn-sm"
              [disabled]="busy()"
              (click)="resetTopic.emit()"
            >
              New topic
            </button>
          </div>
        }

        <div #scrollBody class="ds-msg-list">
          @for (msg of messages(); track msg.id; let isLast = $last) {
            <article
              class="ds-msg"
              [class.mentor]="msg.role === 'MENTOR'"
              [class.user]="msg.role === 'USER'"
            >
              <div class="ds-msg-meta">
                <strong>{{ msg.role === 'MENTOR' ? 'MENTOR' : 'YOU' }}</strong>
                @if (msg.pipelineMeta?.usedFollowUpResolution) {
                  <span class="ds-badge ds-badge-info">Follow-up resolved</span>
                }
              </div>

              <div class="ds-msg-body">
                @for (para of splitParagraphs(msg.content); track $index) {
                  <p>
                    @for (line of splitLines(para); track $index; let lineIdx = $index) {
                      @if (lineIdx > 0) {<br />}
                      @for (seg of parseBold(line); track $index) {
                        @if (seg.bold) {<strong>{{ seg.text }}</strong>} @else {<span>{{ seg.text }}</span>}
                      }
                    }
                  </p>
                }
              </div>

              @if (msg.role === 'MENTOR' && isLast && (msg.followUpSuggestions?.length ?? 0) > 0) {
                <div class="ds-followups">
                  @for (s of msg.followUpSuggestions!; track s) {
                    <button
                      type="button"
                      class="ds-followup-chip"
                      [disabled]="busy()"
                      (click)="sendAction('FREEFORM', s)"
                    >
                      {{ s }}
                    </button>
                  }
                </div>
              }
            </article>
          }

          @if (busy()) {
            <div class="ds-mentor-thinking">
              <span class="ds-spinner"></span>
              <span>Analyzing scenario context...</span>
            </div>
          }
        </div>

        <footer class="ds-drawer-foot">
          <form class="ds-input-row" (ngSubmit)="submitFreeform()">
            <input
              type="text"
              class="ds-input"
              name="mentorQuestion"
              placeholder="Ask about logs, code, or evidence..."
              aria-label="Ask the Investigation Mentor"
              [(ngModel)]="draft"
              [disabled]="busy()"
            />
            <button
              type="submit"
              class="ds-btn ds-btn-primary"
              [disabled]="busy() || !draft.trim()"
            >
              Send
            </button>
          </form>
          <div class="ds-advisory-label">Advisory only • Offline</div>
        </footer>
      </aside>
    }
  `,
  styles: `
    .ds-drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 840;
      background: rgba(15, 23, 42, 0.28);
    }

    .ds-drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(450px, calc(100vw - 32px));
      z-index: 850;
      background: #ffffff;
      border-left: 1px solid #d1d5db;
      box-shadow: -8px 0 32px rgba(15, 23, 42, 0.16);
      display: flex;
      flex-direction: column;
    }

    .ds-drawer-head {
      padding: 14px 16px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .ds-drawer-title {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #0d549b;
      font-size: 15px;
    }

    .ds-chips {
      padding: 10px 14px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      border-bottom: 1px solid #e5e7eb;
      background: #fafafa;
    }

    .ds-chip {
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid #bfd6ee;
      background: #eef5fc;
      color: #0d549b;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .ds-chip:hover:not(:disabled) {
      background: #dbeafe;
    }

    .ds-topic-bar {
      padding: 7px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: #f5f6f8;
      border-bottom: 1px solid #e5e7eb;
      font-size: 12px;
      color: #374151;
    }

    .ds-msg-list {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ds-msg {
      padding: 11px 13px;
      border-radius: 8px;
      border: 1px solid #e5e7eb;
      border-left-width: 4px;
      font-size: 13px;
      line-height: 1.5;
    }

    .ds-msg.mentor {
      background: #f5f6f8;
      border-left-color: #0d549b;
    }

    .ds-msg.user {
      background: #ffffff;
      border-left-color: #b0cb1f;
    }

    .ds-msg-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 5px;
      font-size: 11px;
      letter-spacing: 0.04em;
      color: #4b5563;
    }

    .ds-msg-body p {
      margin: 0 0 8px;
      color: #111827;
    }

    .ds-msg-body p:last-child {
      margin-bottom: 0;
    }

    .ds-followups {
      margin-top: 10px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-followup-chip {
      padding: 4px 9px;
      border-radius: 6px;
      border: 1px solid #d1d5db;
      background: #ffffff;
      color: #0d549b;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .ds-followup-chip:hover:not(:disabled) {
      border-color: #0d549b;
      background: #eef5fc;
    }

    .ds-mentor-thinking {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #4b5563;
      font-size: 12.5px;
    }

    .ds-drawer-foot {
      padding: 12px 14px;
      border-top: 1px solid #e5e7eb;
      background: #fafafa;
    }

    .ds-input-row {
      display: flex;
      gap: 8px;
    }

    .ds-advisory-label {
      margin-top: 6px;
      font-size: 11px;
      color: #6b7280;
      text-align: right;
    }
  `,
})
export class AiMentorDrawerComponent implements AfterViewChecked {
  readonly open = input.required<boolean>();
  readonly messages = input.required<MentorMessage[]>();
  readonly revealedHintLevel = input<number>(0);
  readonly totalHintCount = input<number>(4);
  readonly activeTopicLabel = input<string | null | undefined>(null);
  readonly busy = input<boolean>(false);

  readonly close = output<void>();
  readonly ask = output<{ actionType: MentorActionType; question: string }>();
  readonly resetTopic = output<void>();

  @ViewChild('scrollBody') private scrollBody?: ElementRef<HTMLDivElement>;
  protected draft = '';
  private lastMsgCount = 0;

  ngAfterViewChecked(): void {
    const count = this.messages().length;
    if (this.open() && count !== this.lastMsgCount && this.scrollBody?.nativeElement) {
      this.lastMsgCount = count;
      const el = this.scrollBody.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }

  protected sendAction(actionType: MentorActionType, question: string): void {
    if (this.busy()) return;
    this.ask.emit({ actionType, question });
  }

  protected submitFreeform(): void {
    const q = this.draft.trim();
    if (!q || this.busy()) return;
    this.draft = '';
    this.ask.emit({ actionType: 'FREEFORM', question: q });
  }

  protected splitParagraphs(text: string): string[] {
    return (text || '').split(/\n\n+/);
  }

  protected splitLines(para: string): string[] {
    return para.split('\n');
  }

  protected parseBold(line: string): FormattedSegment[] {
    const segments: FormattedSegment[] = [];
    const regex = /\*\*([^*]+)\*\*/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        segments.push({ text: line.slice(lastIndex, match.index), bold: false });
      }
      segments.push({ text: match[1], bold: true });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      segments.push({ text: line.slice(lastIndex), bold: false });
    }
    return segments.length > 0 ? segments : [{ text: line, bold: false }];
  }
}
