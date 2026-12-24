import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { CurrentUserService } from '../../../../core/services/current-user.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog.component';
import { TourType } from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';

interface StageDef {
  label: string;
  route: () => string[] | null;
}

@Component({
  selector: 'app-ds-header',
  imports: [RouterLink, ConfirmDialogComponent],
  template: `
    <header class="ds-header no-print">
      <div class="ds-header-left">
        <a
          class="ds-brand"
          routerLink="/debugsim"
          data-tour="app-branding"
          aria-label="DebugSim Dashboard"
        >
          <span class="ds-brand-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0d549b" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="m8 2 1.88 1.88" />
              <path d="M14.12 3.88 16 2" />
              <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
              <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
              <path d="M12 20v-9" />
              <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
              <path d="M6 13H2" />
              <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
              <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
              <path d="M22 13h-4" />
              <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
            </svg>
          </span>
          <span class="ds-brand-copy">
            <span class="ds-brand-title">DebugSim</span>
            <span class="ds-brand-tagline">Think. Investigate. Debug. Resolve.</span>
          </span>
        </a>
        <a class="ds-fie-link" [routerLink]="fieHomeRoute()" title="Return to Framework Intelligence">
          ← FIE
        </a>
      </div>

      @if (breadcrumbIndex() !== null) {
        <nav class="ds-stepper" aria-label="Investigation progress">
          @for (stage of stages; track stage.label; let idx = $index) {
            @if (idx > 0) {
              <span class="ds-step-sep" aria-hidden="true">›</span>
            }
            @if (idx < (breadcrumbIndex() ?? 0)) {
              <a
                class="ds-step completed"
                [routerLink]="stage.route() ?? ['/debugsim']"
              >
                <span class="ds-step-dot">✓</span>
                <span>{{ stage.label }}</span>
              </a>
            } @else if (idx === breadcrumbIndex()) {
              <span class="ds-step active" aria-current="step">
                <span class="ds-step-dot">{{ idx + 1 }}</span>
                <span>{{ stage.label }}</span>
              </span>
            } @else {
              <span class="ds-step disabled" aria-disabled="true">
                <span class="ds-step-dot">{{ idx + 1 }}</span>
                <span>{{ stage.label }}</span>
              </span>
            }
          }
        </nav>
      }

      <div class="ds-header-right">
        <div class="ds-font-group" role="group" aria-label="Text size controls">
          <button
            type="button"
            class="ds-font-btn"
            aria-label="Decrease font size"
            [disabled]="state.fontSize() === 'small'"
            (click)="state.stepFontSize(-1)"
          >
            A−
          </button>
          <button
            type="button"
            class="ds-font-btn"
            [class.active]="state.fontSize() === 'default'"
            aria-label="Reset font size to default"
            (click)="state.setFontSize('default')"
          >
            A
          </button>
          <button
            type="button"
            class="ds-font-btn"
            aria-label="Increase font size"
            [disabled]="state.fontSize() === 'xlarge'"
            (click)="state.stepFontSize(1)"
          >
            A+
          </button>
        </div>

        @if (state.backTarget(); as target) {
          <a class="ds-btn ds-btn-secondary ds-btn-sm" [routerLink]="target">← Back</a>
        }

        <div class="ds-menu-wrap" data-tour="help-menu">
          <button
            type="button"
            class="ds-btn ds-btn-secondary ds-btn-sm"
            [attr.aria-expanded]="menuOpen()"
            aria-haspopup="menu"
            (click)="toggleMenu($event)"
          >
            Take a Product Tour ▾
          </button>
          @if (menuOpen()) {
            <div class="ds-menu" role="menu" (click)="$event.stopPropagation()">
              <button type="button" class="ds-menu-item" role="menuitem" (click)="launchTour('COMPLETE')">
                Complete Product Tour
              </button>
              <button type="button" class="ds-menu-item" role="menuitem" (click)="launchTour('DASHBOARD')">
                Dashboard Tour
              </button>
              <button type="button" class="ds-menu-item" role="menuitem" (click)="launchTour('WORKSPACE')">
                Investigation Workspace Tour
              </button>
              @if (currentUser.isTrainer()) {
                <div class="ds-menu-divider" role="separator"></div>
                <button
                  type="button"
                  class="ds-menu-item ds-menu-trainer"
                  role="menuitem"
                  (click)="goToTrainer()"
                >
                  Trainer Mode (Manage Content)
                </button>
              }
            </div>
          }
        </div>

        <button
          type="button"
          class="ds-btn ds-btn-ghost ds-btn-sm"
          title="Reset all investigation sessions"
          (click)="resetConfirmOpen.set(true)"
        >
          Reset
        </button>
      </div>
    </header>

    <app-confirm-dialog
      [open]="resetConfirmOpen()"
      title="Reset all DebugSim progress?"
      message="This will permanently clear all of your investigation sessions, unlocked evidence, notes, scores, and preferences on the server."
      confirmLabel="Reset Progress"
      [destructive]="true"
      [busy]="resetting()"
      (cancelled)="resetConfirmOpen.set(false)"
      (confirmed)="confirmReset()"
    ></app-confirm-dialog>
  `,
  styles: `
    .ds-header {
      position: sticky;
      top: 0;
      z-index: 500;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 10px 20px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
      flex-wrap: wrap;
    }

    .ds-header-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .ds-brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: inherit;
    }

    .ds-brand-icon {
      width: 36px;
      height: 36px;
      border-radius: 9px;
      background: #b0cb1f;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }

    .ds-brand-copy {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }

    .ds-brand-title {
      font-size: 16px;
      font-weight: 800;
      color: #0d549b;
      letter-spacing: -0.02em;
    }

    .ds-brand-tagline {
      font-size: 11px;
      color: #6b7280;
    }

    .ds-fie-link {
      font-size: 12px;
      font-weight: 600;
      color: #475569;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid #e5e7eb;
      text-decoration: none;
    }

    .ds-fie-link:hover {
      background: #f5f6f8;
      color: #0d549b;
      text-decoration: none;
    }

    .ds-stepper {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
      padding: 2px 0;
    }

    .ds-step {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 8px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      white-space: nowrap;
    }

    .ds-step-dot {
      width: 18px;
      height: 18px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      font-size: 10.5px;
      font-weight: 700;
    }

    .ds-step.completed {
      color: #166534;
    }

    .ds-step.completed .ds-step-dot {
      background: #dcfce7;
      color: #166534;
    }

    .ds-step.completed:hover {
      background: #f0fdf4;
      text-decoration: none;
    }

    .ds-step.active {
      background: #eef5fc;
      color: #0d549b;
    }

    .ds-step.active .ds-step-dot {
      background: #0d549b;
      color: #ffffff;
    }

    .ds-step.disabled {
      color: #9ca3af;
      cursor: default;
    }

    .ds-step.disabled .ds-step-dot {
      background: #f3f4f6;
      color: #9ca3af;
    }

    .ds-step-sep {
      color: #d1d5db;
      font-size: 14px;
    }

    .ds-header-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-font-group {
      display: inline-flex;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      overflow: hidden;
      background: #ffffff;
    }

    .ds-font-btn {
      border: none;
      border-right: 1px solid #e5e7eb;
      background: transparent;
      color: #374151;
      font-size: 12px;
      font-weight: 700;
      padding: 5px 8px;
      cursor: pointer;
    }

    .ds-font-btn:last-child {
      border-right: none;
    }

    .ds-font-btn:hover:not(:disabled) {
      background: #f5f6f8;
    }

    .ds-font-btn.active {
      background: #eef5fc;
      color: #0d549b;
    }

    .ds-font-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .ds-menu-wrap {
      position: relative;
    }

    .ds-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      z-index: 900;
      min-width: 240px;
      background: #ffffff;
      border: 1px solid #d1d5db;
      border-radius: 10px;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .ds-menu-item {
      width: 100%;
      text-align: left;
      background: transparent;
      border: none;
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 13px;
      font-weight: 500;
      color: #111827;
      cursor: pointer;
    }

    .ds-menu-item:hover {
      background: #f5f6f8;
    }

    .ds-menu-divider {
      height: 1px;
      background: #e5e7eb;
      margin: 4px 0;
    }

    .ds-menu-trainer {
      color: #0d549b;
      font-weight: 600;
    }
  `,
})
export class DebugSimHeaderComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly api = inject(DebugSimApiService);
  private readonly notifications = inject(NotificationService);
  protected readonly currentUser = inject(CurrentUserService);
  protected readonly state = inject(DebugSimStateService);

  protected readonly menuOpen = signal(false);
  protected readonly resetConfirmOpen = signal(false);
  protected readonly resetting = signal(false);

  protected readonly breadcrumbIndex = this.state.breadcrumbIndex;
  protected readonly fieHomeRoute = computed(
    () => this.auth.homeRouteForRole(this.currentUser.role()) ?? '/login',
  );

  protected readonly stages: readonly StageDef[] = [
    { label: 'Technology', route: () => ['/debugsim/technologies'] },
    {
      label: 'Incident',
      route: () => {
        const tech = this.state.breadcrumbTech();
        return tech ? ['/debugsim/tracks', tech] : ['/debugsim/technologies'];
      },
    },
    {
      label: 'Investigation',
      route: () => {
        const id = this.state.breadcrumbScenarioId();
        return id ? ['/debugsim/scenarios', id, 'workspace'] : ['/debugsim/technologies'];
      },
    },
    {
      label: 'Resolution',
      route: () => {
        const id = this.state.breadcrumbScenarioId();
        return id ? ['/debugsim/scenarios', id, 'submit'] : ['/debugsim/technologies'];
      },
    },
    {
      label: 'Results',
      route: () => {
        const id = this.state.breadcrumbScenarioId();
        return id ? ['/debugsim/scenarios', id, 'report'] : ['/debugsim'];
      },
    },
  ];

  protected toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.menuOpen.update((v) => !v);
  }

  protected launchTour(type: TourType): void {
    this.menuOpen.set(false);
    this.state.startTour(type);
  }

  protected goToTrainer(): void {
    this.menuOpen.set(false);
    void this.router.navigate(['/debugsim/trainer']);
  }

  protected confirmReset(): void {
    if (this.resetting()) return;
    this.resetting.set(true);
    this.api.resetAllSessions().subscribe({
      next: () => {
        this.resetting.set(false);
        this.resetConfirmOpen.set(false);
        this.state.resetLocalAfterServerReset();
        this.notifications.success('Progress reset', 'All DebugSim sessions have been cleared.');
        void this.router.navigate(['/debugsim']);
      },
      error: (err) => {
        this.resetting.set(false);
        this.notifications.error('Reset failed', err?.message ?? 'Unable to reset progress.');
      },
    });
  }

  @HostListener('document:click', ['$event'])
  protected onOutsideClick(event: MouseEvent): void {
    if (this.menuOpen() && !this.host.nativeElement.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
    }
  }
}
