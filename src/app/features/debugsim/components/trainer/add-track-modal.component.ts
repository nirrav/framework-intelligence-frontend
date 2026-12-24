import {
  Component,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { CreateTrackResponse } from '../../models/debugsim.models';
import { DebugSimTrainerApiService } from '../../services/debugsim-trainer-api.service';

@Component({
  selector: 'app-ds-add-track-modal',
  imports: [FormsModule],
  template: `
    @if (open()) {
      <div class="ds-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ds-add-track-title" (click)="close.emit()">
        <div class="ds-modal-panel" (click)="$event.stopPropagation()">
          <header class="ds-modal-head">
            <h2 id="ds-add-track-title">Add New Technology Track</h2>
            <button type="button" class="ds-modal-x" aria-label="Close modal" (click)="close.emit()">×</button>
          </header>

          <form class="ds-modal-body" (ngSubmit)="submit()">
            @if (errorMsg()) {
              <div class="ds-alert ds-alert-error" role="alert">{{ errorMsg() }}</div>
            }

            <div class="ds-field">
              <label for="ds-track-name">Track / Language Name *</label>
              <input
                id="ds-track-name"
                name="trackName"
                type="text"
                class="ds-input"
                placeholder="e.g. Python FastAPI, Node.js, Go"
                [(ngModel)]="name"
                required
              />
              @if (name.trim()) {
                <div class="ds-slug-preview">
                  <span>Track ID: <code class="ds-mono">{{ previewId() }}</code></span>
                  <span>Slug: <code class="ds-mono">{{ previewSlug() }}</code></span>
                </div>
              }
            </div>

            <div class="ds-field">
              <label for="ds-track-desc">Short Description</label>
              <textarea
                id="ds-track-desc"
                name="trackDesc"
                class="ds-textarea"
                placeholder="Describe what learners will debug in this track..."
                [(ngModel)]="shortDescription"
              ></textarea>
            </div>

            <div class="ds-field">
              <label for="ds-track-starter">Starter Scenario Title (optional)</label>
              <input
                id="ds-track-starter"
                name="starterTitle"
                type="text"
                class="ds-input"
                placeholder="Leave blank for default starter scenario"
                [(ngModel)]="starterScenarioTitle"
              />
            </div>

            <footer class="ds-modal-foot">
              <button type="button" class="ds-btn ds-btn-secondary" [disabled]="saving()" (click)="close.emit()">
                Cancel
              </button>
              <button type="submit" class="ds-btn ds-btn-primary" [disabled]="saving() || !name.trim()">
                {{ saving() ? 'Creating...' : 'Create Track' }}
              </button>
            </footer>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .ds-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(15, 23, 42, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .ds-modal-panel {
      width: min(540px, 100%);
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #d1d5db;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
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
      font-size: 17px;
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
      display: flex;
      flex-direction: column;
      gap: 14px;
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

    .ds-slug-preview {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      font-size: 12px;
      color: #4b5563;
      background: #f5f6f8;
      padding: 6px 10px;
      border-radius: 6px;
    }

    .ds-modal-foot {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 6px;
    }
  `,
})
export class AddTrackModalComponent {
  private readonly trainerApi = inject(DebugSimTrainerApiService);
  readonly open = input.required<boolean>();
  readonly close = output<void>();
  readonly created = output<CreateTrackResponse>();

  protected name = '';
  protected shortDescription = '';
  protected starterScenarioTitle = '';
  protected readonly saving = signal(false);
  protected readonly errorMsg = signal<string | null>(null);

  protected readonly previewId = () =>
    this.name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  protected readonly previewSlug = () =>
    this.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open() && !this.saving()) {
      this.close.emit();
    }
  }

  protected submit(): void {
    const trimmed = this.name.trim();
    if (!trimmed || this.saving()) return;
    this.saving.set(true);
    this.errorMsg.set(null);
    this.trainerApi
      .createTrack({
        name: trimmed,
        shortDescription: this.shortDescription.trim() || undefined,
        starterScenarioTitle: this.starterScenarioTitle.trim() || undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          this.name = '';
          this.shortDescription = '';
          this.starterScenarioTitle = '';
          this.created.emit(res);
        },
        error: (err) => {
          this.errorMsg.set(err?.message ?? 'Unable to create track.');
        },
      });
  }
}
