import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Investigation } from '../../core/models/api.models';
import { CurrentUserService } from '../../core/services/current-user.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { formatDateTime } from '../../core/utils/format.util';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-learner-dashboard',
  imports: [RouterLink, StatusBadgeComponent, LoadingStateComponent, EmptyStateComponent],
  template: `
    <div class="page">
      <div class="welcome-card card">
        <div class="card-body flex items-center justify-between gap-4 wrap">
          <div>
            <h1 class="page-title">Welcome, {{ currentUser.displayName() }}</h1>
            <p class="page-subtitle">
              Investigate framework configuration issues step by step and review clear explanations.
            </p>
          </div>
          <div class="header-actions">
            <a class="btn btn-secondary btn-lg" routerLink="/learner/mentor">
              Ask Guided Mentor
            </a>
            <a class="btn btn-secondary btn-lg" routerLink="/learner/start-investigation">
              Start Investigation
            </a>
            <a class="btn btn-primary btn-lg" routerLink="/debugsim">
              Launch DebugSim Lab
            </a>
          </div>
        </div>
      </div>

      @if (error()) {
        <div class="alert alert-danger" role="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="card">
          <app-loading-state message="Loading your investigations..."></app-loading-state>
        </div>
      } @else {
        <section class="stats-grid" style="max-width: 340px">
          <div class="stat-card">
            <span class="stat-label">Total Investigations</span>
            <span class="stat-value">{{ investigations().length }}</span>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Recent Investigations</h2>
            @if (investigations().length > 0) {
              <a class="btn btn-ghost btn-sm" routerLink="/learner/investigations">View all →</a>
            }
          </div>

          @if (investigations().length === 0) {
            <app-empty-state
              icon="◈"
              title="No investigations yet"
              message="Start your first investigation to diagnose a missing label, lookup, or configuration problem."
            >
              <a class="btn btn-primary" routerLink="/learner/start-investigation">
                Start Investigation
              </a>
            </app-empty-state>
          } @else {
            <div class="card-body-flush table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of investigations().slice(0, 5); track inv.id) {
                    <tr>
                      <td>
                        <div class="font-semibold">{{ inv.name }}</div>
                        @if (inv.description) {
                          <div class="text-small text-muted">{{ inv.description }}</div>
                        }
                      </td>
                      <td>
                        <app-status-badge
                          [label]="inv.status"
                          [tone]="inv.status === 'OPEN' ? 'primary' : inv.status === 'COMPLETED' ? 'success' : 'neutral'"
                        ></app-status-badge>
                      </td>
                      <td class="text-small text-muted">{{ formatDateTime(inv.updatedAt) }}</td>
                      <td>
                        <div class="table-actions">
                          <a class="btn btn-secondary btn-sm" [routerLink]="['/learner/investigations', inv.id]">
                            Open
                          </a>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class LearnerDashboardComponent implements OnInit {
  private readonly investigationService = inject(InvestigationService);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly investigations = signal<Investigation[]>([]);
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.investigationService.listAll().subscribe({
      next: (list) => {
        const sorted = [...list].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
        this.investigations.set(sorted);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Could not load investigations.');
        this.loading.set(false);
      },
    });
  }
}
