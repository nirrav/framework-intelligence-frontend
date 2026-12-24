import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import { TrackMetadata } from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';

@Component({
  selector: 'app-ds-technology-select',
  template: `
    <div class="ds-page">
      <div class="ds-page-head">
        <h1>Select a Technology Track</h1>
        <p>Choose the stack you want to debug. All built-in and custom trainer tracks appear here dynamically.</p>
      </div>

      @if (loading()) {
        <div class="ds-loading-row">
          <span class="ds-spinner"></span>
          <span>Loading available tracks...</span>
        </div>
      } @else if (tracks().length === 0) {
        <div class="ds-alert ds-alert-info">No technology tracks are currently available.</div>
      } @else {
        <div class="ds-tech-grid">
          @for (track of tracks(); track track.id) {
            <article
              class="ds-tech-card ds-card"
              [class.selected]="selectedTech() === track.id"
            >
              <div class="ds-tech-top">
                <div class="ds-tech-badges">
                  <span class="ds-badge ds-badge-brand">{{ track.scenarioCount ?? 0 }} Cases</span>
                  <span class="ds-badge ds-badge-success">{{ track.completedCount ?? 0 }} Solved</span>
                </div>
                @if (selectedTech() === track.id) {
                  <span class="ds-badge ds-badge-info">Selected</span>
                }
              </div>
              <h2 class="ds-tech-name">{{ track.name }}</h2>
              <p class="ds-tech-desc">{{ track.shortDescription }}</p>
              @if (track.focusAreas && track.focusAreas.length > 0) {
                <div class="ds-focus-tags">
                  @for (area of track.focusAreas; track area) {
                    <span class="ds-badge">{{ area }}</span>
                  }
                </div>
              }
              <button
                type="button"
                class="ds-btn ds-btn-primary ds-tech-btn"
                (click)="viewCases(track.id)"
              >
                View {{ track.name }} Cases
              </button>
            </article>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .ds-page {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .ds-page-head h1 {
      font-size: 23px;
      font-weight: 800;
      color: #0d549b;
      margin: 0 0 4px;
    }

    .ds-page-head p {
      margin: 0;
      color: #4b5563;
      font-size: 14px;
    }

    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-tech-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 16px;
    }

    .ds-tech-card {
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      border-width: 2px;
    }

    .ds-tech-card.selected {
      border-color: #0d549b;
      background: #f8fbff;
    }

    .ds-tech-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-tech-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-tech-name {
      font-size: 18px;
      font-weight: 700;
      color: #111827;
      margin: 0;
    }

    .ds-tech-desc {
      font-size: 13.5px;
      color: #374151;
      margin: 0;
      flex: 1;
    }

    .ds-focus-tags {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-tech-btn {
      width: 100%;
      margin-top: 6px;
    }
  `,
})
export class TechnologySelectComponent implements OnInit {
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly tracks = signal<TrackMetadata[]>([]);
  protected readonly selectedTech = () => this.state.preferences().selectedTechnology;

  ngOnInit(): void {
    this.state.setHeaderContext({
      backTarget: ['/debugsim'],
      breadcrumbIndex: 0,
      previewMode: false,
    });
    this.api.getTracks().subscribe({
      next: (tracks) => {
        this.tracks.set(tracks);
        this.state.setTracks(tracks);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Unable to load tracks', err?.message ?? 'Please try again.');
      },
    });
  }

  protected viewCases(techId: string): void {
    this.state.updatePreferences({ selectedTechnology: techId });
    void this.router.navigate(['/debugsim/tracks', techId]);
  }
}
