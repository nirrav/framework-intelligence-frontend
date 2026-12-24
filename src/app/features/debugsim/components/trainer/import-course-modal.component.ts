import {
  Component,
  HostListener,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap, finalize } from 'rxjs/operators';
import {
  ImportResult,
  TrackMetadata,
  ValidationResult,
} from '../../models/debugsim.models';
import { DebugSimTrainerApiService } from '../../services/debugsim-trainer-api.service';

@Component({
  selector: 'app-ds-import-course-modal',
  imports: [FormsModule],
  template: `
    @if (open()) {
      <div class="ds-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ds-import-title" (click)="closeModal()">
        <div class="ds-modal-panel ds-modal-lg" (click)="$event.stopPropagation()">
          <header class="ds-modal-head">
            <h2 id="ds-import-title">Import Course or Scenario JSON</h2>
            <button type="button" class="ds-modal-x" aria-label="Close modal" (click)="closeModal()">×</button>
          </header>

          <div class="ds-modal-body">
            <div
              class="ds-dropzone"
              [class.dragging]="dragging()"
              (dragover)="onDragOver($event)"
              (dragleave)="dragging.set(false)"
              (drop)="onDrop($event)"
              (click)="fileInput.click()"
            >
              <input
                #fileInput
                type="file"
                accept=".json,application/json"
                hidden
                (change)="onFileSelected($event)"
              />
              <strong>Drag &amp; drop a .json file here</strong>
              <span>or click to browse from disk (auto-validates immediately)</span>
            </div>

            <div class="ds-import-controls">
              <div class="ds-field">
                <label for="ds-target-track">Target Language / Track</label>
                <select
                  id="ds-target-track"
                  class="ds-select"
                  [ngModel]="manualTechnology()"
                  (ngModelChange)="onTrackChange($event)"
                >
                  <option value="">
                    Auto-detect from JSON
                    @if (validation()?.detectedTechnology) {
                      (detected: {{ validation()!.detectedTechnology }})
                    }
                  </option>
                  @for (track of tracks(); track track.id) {
                    <option [value]="track.id">{{ track.name }} ({{ track.id }})</option>
                  }
                </select>
              </div>

              <label class="ds-checkbox-row">
                <input
                  type="checkbox"
                  [ngModel]="publishImported()"
                  (ngModelChange)="publishImported.set($event)"
                />
                <span>Publish immediately (show on learner page)</span>
              </label>
            </div>

            <div class="ds-field">
              <div class="ds-textarea-head">
                <label for="ds-import-json">JSON Content (Single Scenario or CoursePackage)</label>
                <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="pasteFromClipboard()">
                  Paste from Clipboard
                </button>
              </div>
              <textarea
                id="ds-import-json"
                class="ds-textarea ds-mono ds-json-area"
                placeholder='Paste {"schemaVersion": "1.0", ...} JSON here...'
                [ngModel]="jsonText()"
                (ngModelChange)="jsonText.set($event)"
              ></textarea>
            </div>

            @if (errors().length > 0) {
              <div class="ds-alert ds-alert-error" role="alert" aria-live="polite">
                <strong>Validation failed ({{ errors().length }} issue(s)):</strong>
                <ul class="ds-err-list">
                  @for (e of errors(); track $index) {
                    <li>{{ e }}</li>
                  }
                </ul>
              </div>
            }

            @if (validation()?.valid && validation()?.previewSummary; as p) {
              <div class="ds-alert ds-alert-success" role="status" aria-live="polite">
                <strong>Ready to import:</strong>
                {{ p.title || 'Scenario Package' }} · Track: <strong>{{ p.technology }}</strong> ·
                Version: v{{ p.version }} · Scenarios: <strong>{{ p.scenarioCount }}</strong>
              </div>
            }
          </div>

          <footer class="ds-modal-foot">
            <button type="button" class="ds-btn ds-btn-secondary" [disabled]="busy()" (click)="validateNow()">
              {{ validating() ? 'Validating...' : 'Validate JSON' }}
            </button>
            <button type="button" class="ds-btn ds-btn-ghost" [disabled]="busy()" (click)="clearAll()">
              Clear
            </button>
            <span class="ds-spacer"></span>
            <button type="button" class="ds-btn ds-btn-secondary" [disabled]="busy()" (click)="closeModal()">
              Cancel
            </button>
            <button
              type="button"
              class="ds-btn ds-btn-primary"
              [disabled]="busy() || !jsonText().trim()"
              (click)="triggerImport()"
            >
              {{ importing() ? 'Importing...' : 'Confirm & Import Course Content' }}
            </button>
          </footer>
        </div>
      </div>
    }
  `,
  styles: `
    .ds-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(15, 23, 42, 0.56);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .ds-modal-panel {
      width: min(780px, 100%);
      max-height: 92vh;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #d1d5db;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ds-modal-head {
      padding: 16px 20px;
      border-bottom: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .ds-modal-head h2 {
      margin: 0;
      font-size: 18px;
      color: #0d549b;
    }

    .ds-modal-x {
      background: transparent;
      border: none;
      font-size: 22px;
      color: #6b7280;
      cursor: pointer;
    }

    .ds-modal-body {
      padding: 18px 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-dropzone {
      border: 2px dashed #9ca3af;
      border-radius: 10px;
      padding: 22px;
      text-align: center;
      background: #fafafa;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      color: #374151;
    }

    .ds-dropzone.dragging,
    .ds-dropzone:hover {
      border-color: #0d549b;
      background: #eef5fc;
    }

    .ds-import-controls {
      display: grid;
      grid-template-columns: minmax(220px, 1fr) auto;
      gap: 14px;
      align-items: end;
    }

    @media (max-width: 640px) {
      .ds-import-controls {
        grid-template-columns: 1fr;
      }
    }

    .ds-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .ds-field label {
      font-size: 13px;
      font-weight: 600;
      color: #111827;
    }

    .ds-checkbox-row {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 500;
      padding-bottom: 8px;
      cursor: pointer;
    }

    .ds-textarea-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .ds-json-area {
      min-height: 200px;
      font-size: 12px;
    }

    .ds-err-list {
      margin: 6px 0 0;
      padding-left: 18px;
    }

    .ds-modal-foot {
      padding: 14px 20px;
      border-top: 1px solid #e5e7eb;
      background: #fafafa;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-spacer {
      flex: 1;
    }
  `,
})
export class ImportCourseModalComponent implements OnChanges, OnDestroy {
  private readonly trainerApi = inject(DebugSimTrainerApiService);

  readonly open = input.required<boolean>();
  readonly tracks = input<TrackMetadata[]>([]);
  readonly close = output<void>();
  readonly imported = output<ImportResult>();

  protected readonly jsonText = signal('');
  protected readonly manualTechnology = signal('');
  protected readonly publishImported = signal(true);
  protected readonly dragging = signal(false);
  protected readonly validating = signal(false);
  protected readonly importing = signal(false);
  protected readonly validation = signal<ValidationResult | null>(null);
  protected readonly errors = signal<string[]>([]);

  protected readonly busy = () => this.validating() || this.importing();

  private readonly import$ = new Subject<void>();
  private readonly sub: Subscription;

  constructor() {
    this.sub = this.import$
      .pipe(
        exhaustMap(() => {
          this.importing.set(true);
          this.errors.set([]);
          return this.trainerApi
            .importJson({
              jsonText: this.jsonText(),
              manualTechnology: this.manualTechnology() || null,
              publishImported: this.publishImported(),
            })
            .pipe(finalize(() => this.importing.set(false)));
        }),
      )
      .subscribe({
        next: (res) => {
          this.clearAll();
          this.imported.emit(res);
        },
        error: (err) => {
          const details = Array.isArray(err?.details) ? err.details.map(String) : [];
          this.errors.set(details.length > 0 ? details : [err?.message ?? 'Import failed.']);
        },
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']) {
      document.body.style.overflow = this.open() ? 'hidden' : '';
    }
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
    this.sub.unsubscribe();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open() && !this.busy()) {
      this.closeModal();
    }
  }

  protected closeModal(): void {
    document.body.style.overflow = '';
    this.close.emit();
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void this.readFile(file);
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (file) void this.readFile(file);
    inputEl.value = '';
  }

  protected onTrackChange(tech: string): void {
    this.manualTechnology.set(tech);
    if (this.jsonText().trim()) {
      this.validateNow();
    }
  }

  protected async pasteFromClipboard(): Promise<void> {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        this.jsonText.set(text);
        this.validateNow();
      }
    } catch {
      this.errors.set(['Clipboard access denied. Paste directly into the text box below.']);
    }
  }

  protected validateNow(): void {
    const text = this.jsonText().trim();
    if (!text) {
      this.errors.set(['Paste or drop a JSON file first.']);
      return;
    }
    this.validating.set(true);
    this.errors.set([]);
    this.trainerApi
      .validateImport({
        jsonText: text,
        manualTechnology: this.manualTechnology() || null,
        publishImported: this.publishImported(),
      })
      .pipe(finalize(() => this.validating.set(false)))
      .subscribe({
        next: (res) => {
          this.validation.set(res);
          this.errors.set(res.valid ? [] : res.errors ?? ['JSON failed validation.']);
        },
        error: (err) => {
          this.validation.set(null);
          const details = Array.isArray(err?.details) ? err.details.map(String) : [];
          this.errors.set(details.length > 0 ? details : [err?.message ?? 'Validation failed.']);
        },
      });
  }

  protected triggerImport(): void {
    if (this.busy() || !this.jsonText().trim()) return;
    this.import$.next();
  }

  protected clearAll(): void {
    this.jsonText.set('');
    this.validation.set(null);
    this.errors.set([]);
  }

  private async readFile(file: File): Promise<void> {
    const text = await file.text();
    this.jsonText.set(text);
    this.validateNow();
  }
}
