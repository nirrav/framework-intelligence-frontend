import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LogEntry, LogLevel } from '../../models/debugsim.models';
import { HelpPopoverComponent } from '../shared/help-popover.component';

interface TextSegment {
  text: string;
  match: boolean;
}

@Component({
  selector: 'app-ds-log-explorer',
  imports: [FormsModule, HelpPopoverComponent],
  template: `
    <div class="ds-logs">
      <div class="ds-log-legend ds-card">
        <div class="ds-legend-items">
          <span class="ds-legend-item">
            <span class="ds-badge ds-badge-error">ERROR</span> Failure blocking operation
          </span>
          <span class="ds-legend-item">
            <span class="ds-badge ds-badge-warning">WARN</span> Degraded state / anomaly
          </span>
          <span class="ds-legend-item">
            <span class="ds-badge ds-badge-info">INFO</span> Normal checkpoint
          </span>
          <span class="ds-legend-item">
            <span class="ds-badge">DEBUG</span> Trace detail
          </span>
          <app-ds-help-popover topicId="logSeverity"></app-ds-help-popover>
        </div>

        <div class="ds-legend-actions">
          <button
            type="button"
            class="ds-btn ds-btn-secondary ds-btn-sm"
            (click)="askExplainError.emit()"
          >
            Explain this error
          </button>
          @if (hasStackTrace()) {
            <button
              type="button"
              class="ds-btn ds-btn-secondary ds-btn-sm"
              (click)="askExplainStackTrace.emit()"
            >
              Explain stack trace
            </button>
            <app-ds-help-popover topicId="stackTrace"></app-ds-help-popover>
          }
        </div>
      </div>

      <div class="ds-log-toolbar ds-card">
        <input
          type="search"
          class="ds-input ds-log-search"
          placeholder="Search message, source, or stack trace..."
          aria-label="Search logs"
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
        />

        <div class="ds-level-filters" role="group" aria-label="Filter log severity">
          @for (lvl of filterOptions; track lvl) {
            <button
              type="button"
              class="ds-lvl-btn"
              [class.active]="levelFilter() === lvl"
              (click)="setLevel(lvl)"
            >
              {{ lvl }}
            </button>
          }
        </div>
      </div>

      <div class="ds-log-stream ds-card">
        @for (entry of filteredLogs(); track entry.id) {
          <article class="ds-log-row" [class]="'ds-log-row lvl-' + entry.level.toLowerCase()">
            <div class="ds-log-main">
              <span class="ds-log-ts ds-mono">{{ entry.timestamp }}</span>
              <span
                class="ds-badge"
                [class.ds-badge-error]="entry.level === 'ERROR'"
                [class.ds-badge-warning]="entry.level === 'WARN'"
                [class.ds-badge-info]="entry.level === 'INFO'"
              >
                {{ entry.level }}
              </span>
              <span class="ds-log-src ds-mono">
                @for (seg of highlight(entry.source); track $index) {
                  @if (seg.match) {<mark>{{ seg.text }}</mark>} @else {<span>{{ seg.text }}</span>}
                }
              </span>
              <span class="ds-log-msg">
                @for (seg of highlight(entry.message); track $index) {
                  @if (seg.match) {<mark>{{ seg.text }}</mark>} @else {<span>{{ seg.text }}</span>}
                }
              </span>
              @if (entry.stackTrace) {
                <button
                  type="button"
                  class="ds-btn ds-btn-ghost ds-btn-sm"
                  (click)="toggleStack(entry.id)"
                >
                  {{ isStackExpanded(entry.id) ? 'Hide Stack Trace' : 'View Stack Trace' }}
                </button>
              }
            </div>

            @if (entry.stackTrace && isStackExpanded(entry.id)) {
              <pre class="ds-stack-trace ds-mono">@for (seg of highlight(entry.stackTrace); track $index) {@if (seg.match) {<mark>{{ seg.text }}</mark>} @else {<span>{{ seg.text }}</span>}}</pre>
            }
          </article>
        } @empty {
          <div class="ds-log-empty">No log entries match your search or severity filter.</div>
        }
      </div>
    </div>
  `,
  styles: `
    .ds-logs {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ds-log-legend {
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      background: #f5f6f8;
    }

    .ds-legend-items,
    .ds-legend-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 12px;
      color: #374151;
    }

    .ds-log-toolbar {
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .ds-log-search {
      max-width: 340px;
    }

    .ds-level-filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-lvl-btn {
      padding: 5px 11px;
      border-radius: 6px;
      border: 1px solid #d1d5db;
      background: #ffffff;
      color: #374151;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .ds-lvl-btn.active {
      background: #0d549b;
      border-color: #0d549b;
      color: #ffffff;
    }

    .ds-log-stream {
      overflow: hidden;
    }

    .ds-log-row {
      padding: 10px 14px;
      border-bottom: 1px solid #e5e7eb;
      border-left: 3px solid transparent;
    }

    .ds-log-row:last-child {
      border-bottom: none;
    }

    .ds-log-row.lvl-error {
      border-left-color: #dc2626;
      background: #fefcfc;
    }

    .ds-log-row.lvl-warn {
      border-left-color: #d97706;
    }

    .ds-log-main {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 13px;
    }

    .ds-log-ts {
      color: #6b7280;
      font-size: 12px;
      white-space: nowrap;
    }

    .ds-log-src {
      font-size: 12px;
      font-weight: 600;
      color: #0d549b;
      background: #eef5fc;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .ds-log-msg {
      flex: 1;
      min-width: 220px;
      color: #111827;
      word-break: break-word;
    }

    .ds-stack-trace {
      margin: 10px 0 0;
      padding: 12px;
      background: #0f172a;
      color: #e2e8f0;
      border-radius: 8px;
      font-size: 12px;
      line-height: 1.5;
      overflow-x: auto;
      white-space: pre-wrap;
    }

    .ds-log-empty {
      padding: 28px;
      text-align: center;
      color: #6b7280;
    }
  `,
})
export class LogExplorerComponent {
  readonly logs = input.required<LogEntry[]>();
  readonly filterChanged = output<string>();
  readonly askExplainError = output<void>();
  readonly askExplainStackTrace = output<void>();

  protected readonly filterOptions: readonly ('ALL' | LogLevel)[] = [
    'ALL',
    'ERROR',
    'WARN',
    'INFO',
    'DEBUG',
  ];
  protected readonly levelFilter = signal<'ALL' | LogLevel>('ALL');
  protected readonly searchQuery = signal('');
  private readonly expandedIds = signal<Set<string>>(new Set());

  protected readonly hasStackTrace = computed(() =>
    this.logs().some((l) => !!l.stackTrace && l.stackTrace.trim().length > 0),
  );

  protected readonly filteredLogs = computed(() => {
    const level = this.levelFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.logs().filter((entry) => {
      if (level !== 'ALL' && entry.level !== level) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        (entry.stackTrace?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  protected setLevel(level: 'ALL' | LogLevel): void {
    this.levelFilter.set(level);
    this.filterChanged.emit(`Level filter: ${level}`);
  }

  protected toggleStack(id: string): void {
    this.expandedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected isStackExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  protected highlight(text: string): TextSegment[] {
    const q = this.searchQuery().trim();
    if (!q || !text) return [{ text: text || '', match: false }];
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return [{ text, match: false }];
    const segments: TextSegment[] = [];
    if (idx > 0) segments.push({ text: text.slice(0, idx), match: false });
    segments.push({ text: text.slice(idx, idx + q.length), match: true });
    if (idx + q.length < text.length) {
      segments.push({ text: text.slice(idx + q.length), match: false });
    }
    return segments;
  }
}
