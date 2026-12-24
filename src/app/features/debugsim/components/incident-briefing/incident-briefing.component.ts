import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  ScenarioBriefing,
  formatDifficultyLabel,
  formatTrackLabel,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';

@Component({
  selector: 'app-ds-incident-briefing',
  template: `
    <div class="ds-briefing">
      @if (loading()) {
        <div class="ds-loading-row">
          <span class="ds-spinner"></span>
          <span>Loading incident briefing...</span>
        </div>
      } @else if (briefing(); as b) {
        <section class="ds-brief-head ds-card">
          <div class="ds-brief-meta">
            <span class="ds-badge ds-badge-info">{{ trackLabel(b.technology) }}</span>
            <span class="ds-badge">{{ diffLabel(b.difficulty) }}</span>
            <span
              class="ds-badge"
              [class.ds-badge-error]="b.severity === 'SEV-1'"
              [class.ds-badge-warning]="b.severity !== 'SEV-1'"
            >
              {{ b.severity }}
            </span>
            <span class="ds-badge">~{{ b.estimatedMinutes }} min</span>
          </div>

          <div class="ds-brief-title-row">
            <h1>{{ b.title }}</h1>
            @if (b.hasLoggedActions) {
              <button
                type="button"
                class="ds-btn ds-btn-secondary ds-btn-sm"
                [disabled]="busy()"
                (click)="restart()"
              >
                Restart
              </button>
            }
          </div>
        </section>

        <div class="ds-brief-sections">
          <section class="ds-card ds-section-card">
            <h2>1. Incident — What happened?</h2>
            <p>{{ b.plainDescription || b.shortDescription }}</p>
            @if (b.description && b.description !== (b.plainDescription || b.shortDescription)) {
              <p class="ds-muted-detail">{{ b.description }}</p>
            }
          </section>

          <section class="ds-card ds-section-card">
            <h2>2. Impact — What is affected?</h2>
            @if (b.affectedApplication) {
              <div class="ds-impact-app">
                <strong>Affected Application:</strong> {{ b.affectedApplication }}
                @if (b.environment) {
                  <span class="ds-badge">{{ b.environment }}</span>
                }
              </div>
            }
            <p>{{ b.businessImpact || 'Investigate the runtime artifacts to assess system impact.' }}</p>
          </section>

          <section class="ds-card ds-section-card">
            <h2>3. Your task — What needs to be investigated?</h2>
            @if (b.initialObservations.length > 0) {
              <ul class="ds-obs-list">
                @for (item of b.initialObservations; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            } @else {
              <p>Inspect source files, logs, and diagnostic evidence to identify the root cause.</p>
            }
          </section>
        </div>

        <div class="ds-brief-cta">
          <button
            type="button"
            class="ds-btn ds-btn-primary ds-btn-lg"
            [disabled]="busy()"
            (click)="startOrResume()"
          >
            {{ b.hasExistingSession && b.sessionStatus !== 'NOT_STARTED' ? 'RESUME INVESTIGATION' : 'START INVESTIGATION' }}
          </button>
        </div>
      } @else {
        <div class="ds-alert ds-alert-error">Unable to find that incident briefing.</div>
      }
    </div>
  `,
  styles: `
    .ds-briefing {
      display: flex;
      flex-direction: column;
      gap: 18px;
      max-width: 980px;
      margin: 0 auto;
    }

    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-brief-head {
      padding: 24px 26px;
      border-left: 5px solid #0d549b;
    }

    .ds-brief-meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .ds-brief-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .ds-brief-title-row h1 {
      font-size: 24px;
      font-weight: 800;
      color: #111827;
      margin: 0;
    }

    .ds-brief-sections {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-section-card {
      padding: 20px 24px;
    }

    .ds-section-card h2 {
      font-size: 16px;
      font-weight: 700;
      color: #0d549b;
      margin: 0 0 8px;
    }

    .ds-section-card p {
      margin: 0;
      color: #374151;
      font-size: 14px;
      line-height: 1.55;
    }

    .ds-muted-detail {
      margin-top: 8px !important;
      color: #4b5563 !important;
      font-size: 13.5px !important;
    }

    .ds-impact-app {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 8px;
      font-size: 13.5px;
      color: #111827;
    }

    .ds-obs-list {
      margin: 0;
      padding-left: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      color: #374151;
      font-size: 14px;
    }

    .ds-brief-cta {
      display: flex;
      justify-content: flex-end;
      padding-top: 4px;
    }
  `,
})
export class IncidentBriefingComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly briefing = signal<ScenarioBriefing | null>(null);
  private scenarioId = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.scenarioId = params.get('id') ?? '';
      this.loadBriefing();
    });
  }

  protected startOrResume(): void {
    if (this.busy() || !this.scenarioId) return;
    this.busy.set(true);
    this.api.startSession(this.scenarioId).subscribe({
      next: () => {
        this.busy.set(false);
        void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'workspace']);
      },
      error: (err) => {
        this.busy.set(false);
        this.notifications.error('Unable to start session', err?.message ?? 'Please try again.');
      },
    });
  }

  protected restart(): void {
    if (this.busy() || !this.scenarioId) return;
    this.busy.set(true);
    this.api.restartSession(this.scenarioId).subscribe({
      next: () => {
        this.busy.set(false);
        this.notifications.info('Investigation restarted', 'Your session has been reset.');
        void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'workspace']);
      },
      error: (err) => {
        this.busy.set(false);
        this.notifications.error('Unable to restart', err?.message ?? 'Please try again.');
      },
    });
  }

  protected trackLabel(t: string): string {
    return formatTrackLabel(t);
  }

  protected diffLabel(d: string): string {
    return formatDifficultyLabel(d);
  }

  private loadBriefing(): void {
    this.loading.set(true);
    this.api.getBriefing(this.scenarioId).subscribe({
      next: (b) => {
        this.briefing.set(b);
        this.loading.set(false);
        this.state.setHeaderContext({
          backTarget: ['/debugsim/tracks', b.technology],
          breadcrumbIndex: 1,
          tech: b.technology,
          scenarioId: b.id,
          previewMode: false,
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Briefing unavailable', err?.message ?? 'Scenario not found.');
      },
    });
  }
}
