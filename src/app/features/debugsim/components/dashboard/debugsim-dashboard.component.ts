import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  LearnerSession,
  ScenarioSummary,
  TrackMetadata,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';

@Component({
  selector: 'app-ds-dashboard',
  imports: [RouterLink],
  template: `
    <div class="ds-dash">
      <section class="ds-hero ds-card">
        <div class="ds-hero-copy">
          <h1 class="ds-hero-title">Welcome to DebugSim</h1>
          <p class="ds-hero-sub">
            Learn how to find problems, investigate causes and prevent them from happening again.
          </p>
        </div>
        <a
          class="ds-btn ds-btn-primary ds-btn-lg"
          routerLink="/debugsim/technologies"
          data-tour="start-investigating"
        >
          START INVESTIGATING
        </a>
      </section>

      <section class="ds-continue ds-card" data-tour="continue-learning">
        @if (activeResume(); as resume) {
          <div class="ds-continue-copy">
            <span class="ds-badge ds-badge-warning">In Progress</span>
            <span class="ds-continue-title">{{ resume.title }}</span>
            <span class="ds-continue-meta">Pick up where you left off in your investigation.</span>
          </div>
          <a
            class="ds-btn ds-btn-navy"
            [routerLink]="['/debugsim/scenarios', resume.scenarioId, 'workspace']"
          >
            Continue Investigation
          </a>
        } @else {
          <div class="ds-continue-copy">
            <span class="ds-continue-meta">
              Select a technology track below to start your first incident investigation.
            </span>
          </div>
        }
      </section>

      <section class="ds-tracks-section" data-tour="technology-selection">
        <div class="ds-section-head">
          <h2>Technology Tracks</h2>
          <a class="ds-link-subtle" routerLink="/debugsim/technologies">View all →</a>
        </div>

        @if (loading()) {
          <div class="ds-loading-row">
            <span class="ds-spinner"></span>
            <span>Loading tracks and progress...</span>
          </div>
        } @else if (tracks().length === 0) {
          <div class="ds-alert ds-alert-info">
            No technology tracks are available yet. Ask a trainer to publish or import scenarios.
          </div>
        } @else {
          <div class="ds-track-grid">
            @for (track of tracks(); track track.id) {
              <article class="ds-track-card ds-card">
                <div class="ds-track-top">
                  <span class="ds-track-icon" aria-hidden="true">{{ trackInitial(track) }}</span>
                  <div class="ds-track-badges">
                    <span class="ds-badge">{{ track.scenarioCount ?? 0 }} problem(s)</span>
                    <span class="ds-badge ds-badge-success">
                      {{ track.completedCount ?? 0 }}/{{ track.scenarioCount ?? 0 }} done
                    </span>
                  </div>
                </div>
                <h3 class="ds-track-name">{{ track.name }}</h3>
                <p class="ds-track-desc">{{ track.shortDescription }}</p>
                <div class="ds-track-footer">
                  <button
                    type="button"
                    class="ds-btn ds-btn-secondary ds-track-btn"
                    (click)="openTrack(track.id)"
                  >
                    Select {{ track.name }}
                  </button>
                </div>
              </article>
            }
          </div>
        }
      </section>

      <footer class="ds-progress-footer ds-card" data-tour="learning-progress">
        <div class="ds-progress-item">
          <span class="ds-progress-label">Learning Progress:</span>
          <strong>{{ completedCount() }} of {{ totalScenarios() }} investigations completed</strong>
        </div>
        <div class="ds-progress-item">
          <span class="ds-progress-label">Average Score:</span>
          <strong>{{ averageScoreLabel() }}</strong>
        </div>
      </footer>
    </div>
  `,
  styles: `
    .ds-dash {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .ds-hero {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      padding: 26px 28px;
      border-left: 5px solid #0d549b;
      flex-wrap: wrap;
    }

    .ds-hero-title {
      font-size: 26px;
      font-weight: 800;
      color: #0d549b;
      margin: 0 0 6px;
      letter-spacing: -0.02em;
    }

    .ds-hero-sub {
      font-size: 14.5px;
      color: #374151;
      margin: 0;
      max-width: 640px;
    }

    .ds-continue {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 16px 22px;
      background: #f5f6f8;
      flex-wrap: wrap;
    }

    .ds-continue-copy {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-continue-title {
      font-weight: 700;
      color: #111827;
    }

    .ds-continue-meta {
      color: #4b5563;
      font-size: 13.5px;
    }

    .ds-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .ds-section-head h2 {
      font-size: 17px;
      font-weight: 700;
      margin: 0;
      color: #111827;
    }

    .ds-link-subtle {
      font-size: 13px;
      font-weight: 600;
      color: #0d549b;
      text-decoration: none;
    }

    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-track-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
      gap: 16px;
    }

    .ds-track-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .ds-track-card:hover {
      border-color: #0d549b;
      box-shadow: 0 6px 18px rgba(13, 84, 155, 0.08);
    }

    .ds-track-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }

    .ds-track-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #eef5fc;
      border: 1px solid #bfd6ee;
      color: #0d549b;
      font-weight: 800;
      font-size: 14px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }

    .ds-track-badges {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }

    .ds-track-name {
      font-size: 16px;
      font-weight: 700;
      color: #111827;
      margin: 2px 0 0;
    }

    .ds-track-desc {
      font-size: 13px;
      color: #4b5563;
      margin: 0;
      flex: 1;
    }

    .ds-track-footer {
      margin-top: 8px;
    }

    .ds-track-btn {
      width: 100%;
    }

    .ds-progress-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 16px 22px;
      flex-wrap: wrap;
      border-top: 3px solid #b0cb1f;
    }

    .ds-progress-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      color: #111827;
    }

    .ds-progress-label {
      color: #4b5563;
    }
  `,
})
export class DebugSimDashboardComponent implements OnInit {
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly tracks = signal<TrackMetadata[]>([]);
  protected readonly scenarios = signal<ScenarioSummary[]>([]);
  protected readonly sessions = signal<LearnerSession[]>([]);

  protected readonly totalScenarios = computed(() => this.scenarios().length);

  protected readonly completedCount = computed(() => {
    const completedIds = new Set(
      this.sessions()
        .filter((s) => s.status === 'COMPLETED')
        .map((s) => s.scenarioId),
    );
    return this.scenarios().filter((s) => completedIds.has(s.id)).length;
  });

  protected readonly averageScoreLabel = computed(() => {
    const scores = this.sessions()
      .filter((s) => s.status === 'COMPLETED' && typeof s.totalScore === 'number')
      .map((s) => s.totalScore as number);
    if (scores.length === 0) return 'Not scored yet';
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    return `${avg}/100`;
  });

  protected readonly activeResume = computed<{ scenarioId: string; title: string } | null>(() => {
    const inProgress = this.sessions().filter((s) => s.status === 'IN_PROGRESS');
    if (inProgress.length === 0) return null;
    const preferredId = this.state.preferences().lastActiveScenarioId;
    const picked =
      inProgress.find((s) => s.scenarioId === preferredId) ??
      [...inProgress].sort((a, b) => (b.lastUpdatedAt ?? '').localeCompare(a.lastUpdatedAt ?? ''))[0];
    const scenario = this.scenarios().find((sc) => sc.id === picked.scenarioId);
    return {
      scenarioId: picked.scenarioId,
      title: scenario?.title ?? picked.scenarioId,
    };
  });

  ngOnInit(): void {
    this.state.setHeaderContext({ backTarget: null, breadcrumbIndex: null, previewMode: false });
    this.loadDashboard();
  }

  protected openTrack(techId: string): void {
    this.state.updatePreferences({ selectedTechnology: techId });
    void this.router.navigate(['/debugsim/tracks', techId]);
  }

  protected trackInitial(track: TrackMetadata): string {
    const clean = (track.name || track.id).replace(/[^A-Za-z0-9 ]/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase() || 'TR';
  }

  private loadDashboard(): void {
    this.loading.set(true);
    forkJoin({
      tracks: this.api.getTracks().pipe(catchError(() => of([]))),
      scenarios: this.api.getScenarios().pipe(catchError(() => of([]))),
      sessions: this.api.getSessions().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ tracks, scenarios, sessions }) => {
        this.tracks.set(tracks);
        this.state.setTracks(tracks);
        this.scenarios.set(scenarios);
        this.sessions.set(sessions);
        if (scenarios.length > 0) {
          this.state.setTourScenarioFallback(scenarios[0].id);
        }
        this.loading.set(false);
        this.state.maybeShowWelcome();
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Failed to load dashboard', err?.message ?? 'Please try again.');
      },
    });
  }
}
