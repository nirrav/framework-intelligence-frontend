import {
  AfterViewInit,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap } from 'rxjs/operators';
import {
  SimulationResultRecord,
  SimulationRule,
  SourceFile,
} from '../../models/debugsim.models';

interface MonacoDisposable {
  dispose(): void;
}

interface MonacoEditorInstance {
  dispose(): void;
  setModel(model: unknown): void;
  deltaDecorations(oldDecorations: string[], newDecorations: unknown[]): string[];
  getModel(): unknown;
}

interface MonacoNamespace {
  editor: {
    create(container: HTMLElement, options: Record<string, unknown>): MonacoEditorInstance;
    createModel(content: string, language: string): { dispose(): void };
    setModelLanguage(model: unknown, language: string): void;
  };
  Range: new (
    startLineNumber: number,
    startColumn: number,
    endLineNumber: number,
    endColumn: number,
  ) => unknown;
}

type AmdWindow = Window & {
  MonacoEnvironment?: { getWorkerUrl: (moduleId: string, label: string) => string };
  require?: {
    (deps: string[], cb: () => void): void;
    config?: (cfg: Record<string, unknown>) => void;
  };
  monaco?: MonacoNamespace;
};

let monacoLoadPromise: Promise<MonacoNamespace> | null = null;

function loadLocalMonaco(): Promise<MonacoNamespace> {
  if (monacoLoadPromise) return monacoLoadPromise;
  const win = window as AmdWindow;
  if (win.monaco) {
    monacoLoadPromise = Promise.resolve(win.monaco);
    return monacoLoadPromise;
  }

  monacoLoadPromise = new Promise<MonacoNamespace>((resolve, reject) => {
    const bootAmd = () => {
      if (!win.require || !win.require.config) {
        reject(new Error('Local Monaco AMD loader failed to initialize.'));
        return;
      }
      win.require.config({ paths: { vs: '/monaco/vs' } });
      win.require(['vs/editor/editor.main'], () => {
        if (win.monaco) {
          resolve(win.monaco);
        } else {
          reject(new Error('Monaco namespace unavailable after load.'));
        }
      });
    };

    const existing = document.querySelector('script[data-ds-monaco="true"]');
    if (existing) {
      existing.addEventListener('load', bootAmd, { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load local Monaco loader.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = '/monaco/vs/loader.js';
    script.async = true;
    script.setAttribute('data-ds-monaco', 'true');
    script.onload = bootAmd;
    script.onerror = () => reject(new Error('Failed to load local Monaco assets from /monaco/vs/loader.js.'));
    document.head.appendChild(script);
  });

  return monacoLoadPromise;
}

@Component({
  selector: 'app-ds-code-explorer',
  imports: [FormsModule],
  template: `
    <div class="ds-code-layout">
      <aside class="ds-file-sidebar">
        <div class="ds-sidebar-head">SOURCE FILES ({{ files().length }})</div>
        <div class="ds-sidebar-filter">
          <input
            type="search"
            class="ds-input"
            placeholder="Filter files..."
            aria-label="Filter source files"
            [ngModel]="fileFilter()"
            (ngModelChange)="fileFilter.set($event)"
          />
        </div>
        <ul class="ds-file-list" role="listbox" aria-label="Source files">
          @for (file of filteredFiles(); track file.id) {
            <li>
              <button
                type="button"
                class="ds-file-item"
                role="option"
                [attr.aria-selected]="activeFile()?.id === file.id"
                [class.active]="activeFile()?.id === file.id"
                (click)="selectFile(file.id)"
              >
                <span class="ds-file-name">{{ file.name }}</span>
                <span class="ds-file-path ds-mono">{{ file.path }}</span>
              </button>
            </li>
          } @empty {
            <li class="ds-empty-files">No matching files.</li>
          }
        </ul>
      </aside>

      <div class="ds-editor-pane">
        @if (openedTabs().length > 0) {
          <div class="ds-tab-bar">
            <div class="ds-open-tabs" role="tablist" aria-label="Open files">
              @for (tab of openedTabs(); track tab.id) {
                <button
                  type="button"
                  role="tab"
                  class="ds-open-tab"
                  [attr.aria-selected]="activeFile()?.id === tab.id"
                  [class.active]="activeFile()?.id === tab.id"
                  (click)="selectFile(tab.id)"
                >
                  {{ tab.name }}
                </button>
              }
            </div>
            @if (activeFile(); as af) {
              <button
                type="button"
                class="ds-btn ds-btn-secondary ds-btn-sm"
                (click)="explainFile.emit(af)"
              >
                Explain what this {{ af.language }} code does
              </button>
            }
          </div>
        }

        @if (activeFile(); as af) {
          <div class="ds-file-meta">
            <span class="ds-mono ds-meta-path">{{ af.path }}</span>
            @if (af.description) {
              <span class="ds-meta-desc">{{ af.description }}</span>
            }
            @if ((af.highlightedLines?.length ?? 0) > 0) {
              <span class="ds-badge ds-badge-brand">
                {{ af.highlightedLines!.length }} highlighted line(s)
              </span>
            }
          </div>

          <div class="ds-monaco-wrap">
            <div #editorHost class="ds-monaco-host"></div>
            @if (monacoFallback()) {
              <pre class="ds-code-fallback ds-mono"><code>@for (line of codeLines(); track $index) {<span class="ds-fb-line" [class.ds-suspect-line]="isHighlighted($index + 1)"><span class="ds-fb-num">{{ $index + 1 }}</span><span>{{ line }}</span></span>
}</code></pre>
            }
          </div>

          @if (matchingRule(); as rule) {
            <section class="ds-sandbox">
              <button
                type="button"
                class="ds-sandbox-toggle"
                [attr.aria-expanded]="sandboxOpen()"
                (click)="sandboxOpen.update((v) => !v)"
              >
                <span>
                  What-If Sandbox: Test a configuration or code change on
                  <strong>{{ af.name }}</strong>
                </span>
                <span>{{ sandboxOpen() ? '▲ Hide' : '▼ Expand' }}</span>
              </button>

              @if (sandboxOpen()) {
                <div class="ds-sandbox-body">
                  <div class="ds-sandbox-controls">
                    <label class="ds-sandbox-label" [for]="'sim-' + rule.id">
                      {{ rule.title }} (<code>{{ rule.fieldName }}</code>):
                    </label>
                    <select
                      [id]="'sim-' + rule.id"
                      class="ds-select ds-sandbox-select"
                      [ngModel]="selectedSimValue()"
                      (ngModelChange)="selectedSimValue.set($event)"
                    >
                      @for (opt of rule.options; track opt.value) {
                        <option [value]="opt.value">{{ opt.label }}</option>
                      }
                    </select>
                    <button
                      type="button"
                      class="ds-btn ds-btn-primary"
                      [disabled]="simRunning() || !selectedSimValue()"
                      (click)="triggerSimulation(rule.id)"
                    >
                      {{ simRunning() ? 'RUNNING...' : 'RUN SIMULATION' }}
                    </button>
                  </div>

                  @if (currentSimResult(); as res) {
                    <div
                      class="ds-sim-result"
                      [class.pass]="res.outcome === 'PASS'"
                      [class.partial]="res.outcome === 'PARTIAL'"
                      [class.fail]="res.outcome === 'FAIL' || res.outcome === 'NEW_ERROR'"
                    >
                      <div class="ds-sim-head">
                        <span
                          class="ds-badge"
                          [class.ds-badge-success]="res.outcome === 'PASS'"
                          [class.ds-badge-warning]="res.outcome === 'PARTIAL'"
                          [class.ds-badge-error]="res.outcome === 'FAIL' || res.outcome === 'NEW_ERROR'"
                        >
                          {{ res.outcome }}
                        </span>
                        <span class="ds-sim-val ds-mono">{{ rule.fieldName }} = {{ res.value }}</span>
                      </div>
                      <pre class="ds-sim-output ds-mono">{{ res.output }}</pre>
                    </div>
                  }
                </div>
              }
            </section>
          }
        } @else {
          <div class="ds-no-file">Select a source file on the left to inspect its code.</div>
        }
      </div>
    </div>
  `,
  styles: `
    .ds-code-layout {
      display: grid;
      grid-template-columns: 270px minmax(0, 1fr);
      min-height: 520px;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      overflow: hidden;
      background: #ffffff;
    }

    @media (max-width: 860px) {
      .ds-code-layout {
        grid-template-columns: 1fr;
      }
    }

    .ds-file-sidebar {
      border-right: 1px solid #e5e7eb;
      background: #f5f6f8;
      display: flex;
      flex-direction: column;
    }

    .ds-sidebar-head {
      padding: 10px 14px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #4b5563;
      border-bottom: 1px solid #e5e7eb;
    }

    .ds-sidebar-filter {
      padding: 8px 10px;
      border-bottom: 1px solid #e5e7eb;
    }

    .ds-file-list {
      list-style: none;
      margin: 0;
      padding: 6px;
      overflow-y: auto;
      max-height: 520px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .ds-file-item {
      width: 100%;
      text-align: left;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .ds-file-item:hover {
      background: #ebedf2;
    }

    .ds-file-item.active {
      background: #eef5fc;
      border-color: #bfd6ee;
    }

    .ds-file-name {
      font-size: 13px;
      font-weight: 600;
      color: #111827;
    }

    .ds-file-path {
      font-size: 11px;
      color: #6b7280;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ds-empty-files {
      padding: 12px;
      font-size: 12.5px;
      color: #6b7280;
    }

    .ds-editor-pane {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .ds-tab-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 6px 10px;
      background: #fafafa;
      border-bottom: 1px solid #e5e7eb;
      flex-wrap: wrap;
    }

    .ds-open-tabs {
      display: flex;
      gap: 4px;
      overflow-x: auto;
    }

    .ds-open-tab {
      border: 1px solid #e5e7eb;
      background: #f5f6f8;
      color: #374151;
      border-radius: 6px;
      padding: 5px 10px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .ds-open-tab.active {
      background: #ffffff;
      color: #0d549b;
      border-color: #0d549b;
    }

    .ds-file-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      background: #f5f6f8;
      border-bottom: 1px solid #e5e7eb;
      font-size: 12px;
      flex-wrap: wrap;
    }

    .ds-meta-path {
      font-weight: 600;
      color: #0d549b;
    }

    .ds-meta-desc {
      color: #4b5563;
      flex: 1;
    }

    .ds-monaco-wrap {
      position: relative;
      flex: 1;
      min-height: 390px;
    }

    .ds-monaco-host {
      width: 100%;
      height: 410px;
    }

    .ds-code-fallback {
      margin: 0;
      padding: 10px 0;
      font-size: 12.5px;
      line-height: 1.55;
      overflow: auto;
      max-height: 410px;
      background: #ffffff;
      color: #111827;
    }

    .ds-fb-line {
      display: flex;
      padding: 0 12px;
    }

    .ds-fb-num {
      width: 40px;
      flex-shrink: 0;
      color: #9ca3af;
      user-select: none;
    }

    .ds-sandbox {
      border-top: 1px solid #e5e7eb;
      background: #fafafa;
    }

    .ds-sandbox-toggle {
      width: 100%;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #eef5fc;
      border: none;
      color: #0d549b;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
    }

    .ds-sandbox-body {
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ds-sandbox-controls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-sandbox-label {
      font-size: 13px;
      font-weight: 600;
      color: #111827;
    }

    .ds-sandbox-select {
      max-width: 300px;
    }

    .ds-sim-result {
      padding: 12px;
      border-radius: 8px;
      border: 1px solid #d1d5db;
      background: #ffffff;
    }

    .ds-sim-result.pass {
      border-color: #86efac;
      background: #f0fdf4;
    }

    .ds-sim-result.partial {
      border-color: #fcd34d;
      background: #fffbeb;
    }

    .ds-sim-result.fail {
      border-color: #fca5a5;
      background: #fef2f2;
    }

    .ds-sim-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }

    .ds-sim-val {
      font-size: 12px;
      color: #374151;
    }

    .ds-sim-output {
      margin: 0;
      font-size: 12px;
      white-space: pre-wrap;
      color: #111827;
    }

    .ds-no-file {
      padding: 36px;
      color: #6b7280;
      text-align: center;
    }
  `,
})
export class CodeExplorerComponent implements AfterViewInit, OnChanges, OnDestroy {
  readonly files = input.required<SourceFile[]>();
  readonly openedFileIds = input<string[]>([]);
  readonly activeFileId = input<string | null>(null);
  readonly simulationRules = input<SimulationRule[]>([]);
  readonly simulationResults = input<Record<string, SimulationResultRecord>>({});
  readonly simRunning = input<boolean>(false);

  readonly fileSelected = output<string>();
  readonly explainFile = output<SourceFile>();
  readonly runSimulation = output<{ ruleId: string; value: string }>();

  @ViewChild('editorHost') private editorHost?: ElementRef<HTMLDivElement>;

  protected readonly fileFilter = signal('');
  protected readonly sandboxOpen = signal(false);
  protected readonly selectedSimValue = signal('');
  protected readonly monacoFallback = signal(false);

  private monaco?: MonacoNamespace;
  private editor?: MonacoEditorInstance;
  private currentModel?: MonacoDisposable;
  private decorations: string[] = [];
  private viewReady = false;
  private readonly simClick$ = new Subject<{ ruleId: string; value: string }>();
  private readonly subs = new Subscription();

  protected readonly filteredFiles = computed(() => {
    const q = this.fileFilter().trim().toLowerCase();
    if (!q) return this.files();
    return this.files().filter(
      (f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q),
    );
  });

  protected readonly activeFile = computed<SourceFile | null>(() => {
    const list = this.files();
    if (list.length === 0) return null;
    const id = this.activeFileId();
    return list.find((f) => f.id === id) ?? list[0];
  });

  protected readonly openedTabs = computed<SourceFile[]>(() => {
    const ids = this.openedFileIds();
    const list = this.files();
    const map = new Map(list.map((f) => [f.id, f]));
    const tabs = ids.map((id) => map.get(id)).filter((f): f is SourceFile => !!f);
    if (tabs.length === 0 && list.length > 0) return [list[0]];
    return tabs;
  });

  protected readonly codeLines = computed(() => (this.activeFile()?.content ?? '').split('\n'));

  protected readonly matchingRule = computed<SimulationRule | null>(() => {
    const af = this.activeFile();
    if (!af) return null;
    return (
      this.simulationRules().find(
        (r) =>
          r.filePath === af.path ||
          r.filePath.endsWith(af.name) ||
          af.path.endsWith(r.filePath),
      ) ?? null
    );
  });

  protected readonly currentSimResult = computed<SimulationResultRecord | null>(() => {
    const rule = this.matchingRule();
    if (!rule) return null;
    return this.simulationResults()[rule.id] ?? null;
  });

  constructor() {
    this.subs.add(
      this.simClick$
        .pipe(
          exhaustMap(async (payload) => {
            this.runSimulation.emit(payload);
            return payload;
          }),
        )
        .subscribe(),
    );
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.syncDefaultSimValue();
    void this.initMonaco();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['activeFileId'] || changes['files'] || changes['simulationRules']) {
      this.syncDefaultSimValue();
    }
    if (this.viewReady && (changes['activeFileId'] || changes['files'])) {
      this.renderFileInMonaco();
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.currentModel?.dispose();
    this.editor?.dispose();
  }

  protected selectFile(fileId: string): void {
    this.fileSelected.emit(fileId);
  }

  protected triggerSimulation(ruleId: string): void {
    const value = this.selectedSimValue();
    if (!value || this.simRunning()) return;
    this.simClick$.next({ ruleId, value });
  }

  protected isHighlighted(lineNum: number): boolean {
    return this.activeFile()?.highlightedLines?.includes(lineNum) ?? false;
  }

  private syncDefaultSimValue(): void {
    const rule = this.matchingRule();
    if (!rule) {
      this.selectedSimValue.set('');
      return;
    }
    const exists = rule.options.some((o) => o.value === this.selectedSimValue());
    if (!exists) {
      const existingResult = this.simulationResults()[rule.id];
      this.selectedSimValue.set(existingResult?.value ?? rule.options[0]?.value ?? '');
    }
  }

  private async initMonaco(): Promise<void> {
    if (!this.editorHost?.nativeElement) return;
    try {
      const monaco = await loadLocalMonaco();
      this.monaco = monaco;
      this.editor = monaco.editor.create(this.editorHost.nativeElement, {
        value: '',
        language: 'plaintext',
        readOnly: true,
        minimap: { enabled: false },
        fontSize: 13,
        lineNumbers: 'on',
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: 'on',
        theme: 'vs',
      });
      this.monacoFallback.set(false);
      this.renderFileInMonaco();
    } catch {
      this.monacoFallback.set(true);
    }
  }

  private renderFileInMonaco(): void {
    if (!this.monaco || !this.editor) return;
    const af = this.activeFile();
    if (!af) return;
    const lang = this.mapLanguage(af.language);
    const nextModel = this.monaco.editor.createModel(af.content ?? '', lang);
    this.editor.setModel(nextModel);
    this.currentModel?.dispose();
    this.currentModel = nextModel;

    const lines = af.highlightedLines ?? [];
    const newDecorations = lines.map((line) => ({
      range: new this.monaco!.Range(line, 1, line, 1),
      options: {
        isWholeLine: true,
        className: 'ds-suspect-line',
      },
    }));
    this.decorations = this.editor.deltaDecorations(this.decorations, newDecorations);
  }

  private mapLanguage(lang: string): string {
    switch (lang) {
      case 'html':
      case 'jsp':
        return 'html';
      case 'xml':
        return 'xml';
      case 'typescript':
        return 'typescript';
      case 'javascript':
        return 'javascript';
      case 'sql':
        return 'sql';
      case 'json':
        return 'json';
      case 'yaml':
        return 'yaml';
      case 'ini':
        return 'ini';
      default:
        return 'java';
    }
  }
}
