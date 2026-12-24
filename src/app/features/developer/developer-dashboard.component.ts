import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DeveloperDashboardResponse } from '../../core/models/incident-platform.models';
import { CurrentUserService } from '../../core/services/current-user.service';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { formatDateTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-developer-dashboard',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">
            Welcome back{{ currentUser.displayName() ? ', ' + currentUser.displayName() : '' }}
          </h1>
          <p class="page-subtitle">
            Search published incidents, inspect verified root causes, and troubleshoot directly
            with the deterministic Developer Mentor.
          </p>
        </div>
        <div class="header-actions">
          <a class="btn btn-secondary" routerLink="/developer/incidents">Explore Incidents</a>
          <a class="btn btn-primary" routerLink="/developer/mentor">Ask Developer Mentor</a>
        </div>
      </div>

      @if (loading()) {
        <app-loading-state message="Loading developer overview..."></app-loading-state>
      } @else if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      } @else if (dashboard(); as d) {
        <section class="stats-grid" aria-label="Platform metrics">
          <div class="stat-card">
            <span class="stat-label">Published Incidents</span>
            <span class="stat-value">{{ d.publishedIncidentCount }}</span>
            <span class="stat-meta">Indexed in central repository</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Your Conversations</span>
            <span class="stat-value">{{ d.conversationCount }}</span>
            <span class="stat-meta">Saved Developer Mentor threads</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Technologies Covered</span>
            <span class="stat-value">{{ techEntries().length }}</span>
            <span class="stat-meta">Active stacks with published incidents</span>
          </div>
          @if (d.searchEngine) {
            <div class="stat-card">
              <span class="stat-label">Search Engine</span>
              <span class="stat-value mono" style="font-size: 18px">{{ d.searchEngine }}</span>
              <span class="stat-meta">Deterministic retrieval backend</span>
            </div>
          }
        </section>

        @if (techEntries().length > 0) {
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Incidents by Technology</h2>
                <p class="card-subtitle">Click a technology to filter the Incident Explorer.</p>
              </div>
            </div>
            <div class="card-body">
              <div class="flex wrap gap-2">
                @for (entry of techEntries(); track entry.tech) {
                  <a
                    class="tag tech-link"
                    [routerLink]="['/developer/incidents']"
                    [queryParams]="{ technology: entry.tech }"
                  >
                    {{ entry.tech }} · <strong>{{ entry.count }}</strong>
                  </a>
                }
              </div>
            </div>
          </section>
        }

        <div class="grid grid-2">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Recent Conversations</h2>
                <p class="card-subtitle">Continue an existing troubleshooting session.</p>
              </div>
              <a class="btn btn-ghost btn-sm" routerLink="/developer/conversations">View all →</a>
            </div>
            <div class="card-body">
              @if (d.recentConversations.length === 0) {
                <app-empty-state
                  title="No conversations yet"
                  message="Start a new troubleshooting thread with the Developer Mentor."
                ></app-empty-state>
              } @else {
                <div class="dev-list">
                  @for (c of d.recentConversations; track c.id) {
                    <a
                      class="dev-list-item"
                      [routerLink]="['/developer/mentor']"
                      [queryParams]="{ conversationId: c.id }"
                    >
                      <div class="dev-item-title">{{ c.title }}</div>
                      <div class="dev-item-meta">{{ formatDateTime(c.updatedAt) }}</div>
                    </a>
                  }
                </div>
              }
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Recent Published Incidents</h2>
                <p class="card-subtitle">Open an incident to review symptoms, root cause, and resolution.</p>
              </div>
              <a class="btn btn-ghost btn-sm" routerLink="/developer/incidents">Explore all →</a>
            </div>
            <div class="card-body">
              @if (d.recentIncidents.length === 0) {
                <app-empty-state
                  title="No published incidents"
                  message="Published incidents uploaded by trainers will appear here."
                ></app-empty-state>
              } @else {
                <div class="dev-list">
                  @for (inc of d.recentIncidents; track inc.incidentId) {
                    <a
                      class="dev-list-item"
                      [routerLink]="['/developer/incidents', inc.incidentId]"
                    >
                      <div class="flex items-center justify-between gap-2 wrap">
                        <span class="dev-item-title">{{ inc.title }}</span>
                        <app-status-badge [label]="inc.technology" tone="info"></app-status-badge>
                      </div>
                      <div class="dev-item-meta">
                        <span class="mono">{{ inc.incidentId }}</span>
                        @if (inc.category) {
                          · {{ inc.category }}
                        }
                      </div>
                    </a>
                  }
                </div>
              }
            </div>
          </section>
        </div>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Quick Troubleshooting Actions</h2>
          </div>
          <div class="card-body">
            <div class="flex wrap gap-3">
              <a
                class="btn btn-secondary"
                routerLink="/developer/mentor"
                [queryParams]="{ q: 'Why is my Spring transaction rolling back?' }"
              >
                Spring Transaction Rollback
              </a>
              <a
                class="btn btn-secondary"
                routerLink="/developer/mentor"
                [queryParams]="{ q: 'What causes this NullPointerException?' }"
              >
                NullPointerException Analysis
              </a>
              <a
                class="btn btn-secondary"
                routerLink="/developer/incidents"
                [queryParams]="{ q: 'JSP compilation' }"
              >
                Search JSP Compilation Failures
              </a>
              <a
                class="btn btn-secondary"
                routerLink="/developer/incidents"
                [queryParams]="{ q: 'Angular API failure' }"
              >
                Search Angular API Failures
              </a>
            </div>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .tech-link {
      gap: 6px;
      padding: 6px 12px;
      text-decoration: none;
      color: var(--fie-text);
      font-size: 12.5px;
    }

    .tech-link:hover {
      border-color: #0f766e;
      background: #f0fdfa;
      color: #0f766e;
      text-decoration: none;
    }

    .dev-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .dev-list-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 11px 13px;
      border-radius: var(--fie-radius);
      border: 1px solid var(--fie-border);
      background: var(--fie-surface-subtle);
      color: var(--fie-text);
      text-decoration: none;
    }

    .dev-list-item:hover {
      border-color: #0f766e;
      background: #f0fdfa;
      text-decoration: none;
    }

    .dev-item-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--fie-text);
    }

    .dev-item-meta {
      font-size: 12px;
      color: var(--fie-text-muted);
    }
  `,
})
export class DeveloperDashboardComponent implements OnInit {
  private readonly developerApi = inject(DeveloperApiService);
  protected readonly currentUser = inject(CurrentUserService);
  protected readonly formatDateTime = formatDateTime;

  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly dashboard = signal<DeveloperDashboardResponse | null>(null);

  protected readonly techEntries = computed(() => {
    const map = this.dashboard()?.incidentsByTechnology ?? {};
    return Object.entries(map)
      .map(([tech, count]) => ({ tech, count }))
      .sort((a, b) => b.count - a.count || a.tech.localeCompare(b.tech));
  });

  ngOnInit(): void {
    this.developerApi.getDashboard().subscribe({
      next: (res) => {
        this.dashboard.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.message ?? 'Unable to load developer dashboard.');
        this.loading.set(false);
      },
    });
  }
}
