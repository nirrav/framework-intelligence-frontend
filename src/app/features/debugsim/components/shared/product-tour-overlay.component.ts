import {
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { firstValueFrom } from 'rxjs';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

@Component({
  selector: 'app-ds-product-tour-overlay',
  template: `
    @if (state.tourActive() && currentStep(); as step) {
      <div class="ds-tour-root" aria-live="polite">
        @if (rect(); as r) {
          <div class="ds-scrim" [style.top.px]="0" [style.left.px]="0" [style.width.%]="100" [style.height.px]="r.top"></div>
          <div class="ds-scrim" [style.top.px]="r.top" [style.left.px]="0" [style.width.px]="r.left" [style.height.px]="r.height"></div>
          <div class="ds-scrim" [style.top.px]="r.top" [style.left.px]="r.left + r.width" [style.right.px]="0" [style.height.px]="r.height"></div>
          <div class="ds-scrim" [style.top.px]="r.top + r.height" [style.left.px]="0" [style.width.%]="100" [style.bottom.px]="0"></div>
          <div
            class="ds-tour-ring"
            [style.top.px]="r.top"
            [style.left.px]="r.left"
            [style.width.px]="r.width"
            [style.height.px]="r.height"
          ></div>
        } @else {
          <div class="ds-scrim ds-scrim-full"></div>
        }

        <div
          class="ds-tour-tooltip"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="step.title"
          [style.top.px]="tooltipPos().top"
          [style.left.px]="tooltipPos().left"
        >
          <div class="ds-tour-meta">
            <span class="ds-badge ds-badge-brand">
              {{ step.scope === 'DASHBOARD' ? 'Dashboard' : 'Workspace' }} · Step {{ stepIndex() + 1 }} of {{ totalSteps() }}
            </span>
            <button
              type="button"
              class="ds-tour-close"
              aria-label="Close product tour"
              (click)="state.closeTour()"
            >
              ×
            </button>
          </div>
          <h3 class="ds-tour-title">{{ step.title }}</h3>
          <p class="ds-tour-desc">{{ step.description }}</p>
          <div class="ds-tour-actions">
            <button
              type="button"
              class="ds-btn ds-btn-ghost ds-btn-sm"
              (click)="state.closeTour()"
            >
              Exit Tour
            </button>
            <div class="ds-tour-nav">
              <button
                type="button"
                class="ds-btn ds-btn-secondary ds-btn-sm"
                [disabled]="stepIndex() === 0"
                (click)="state.prevTourStep()"
              >
                Previous
              </button>
              <button
                type="button"
                class="ds-btn ds-btn-primary ds-btn-sm"
                (click)="state.nextTourStep()"
              >
                {{ isLast() ? 'Finish Tour' : 'Next' }}
              </button>
            </div>
          </div>
          <div class="ds-tour-kbd">Use ← / → arrow keys to navigate, Esc to exit</div>
        </div>
      </div>
    }
  `,
  styles: `
    .ds-tour-root {
      position: fixed;
      inset: 0;
      z-index: 1200;
      pointer-events: auto;
    }

    .ds-scrim {
      position: fixed;
      background: rgba(15, 23, 42, 0.52);
      transition: all 0.2s ease;
    }

    .ds-scrim-full {
      inset: 0;
    }

    .ds-tour-ring {
      position: fixed;
      border-radius: 10px;
      border: 3px solid #b0cb1f;
      box-shadow: 0 0 0 4px rgba(13, 84, 155, 0.35);
      pointer-events: none;
      transition: all 0.2s ease;
    }

    .ds-tour-tooltip {
      position: fixed;
      width: min(360px, calc(100vw - 24px));
      background: #ffffff;
      border: 1px solid #d1d5db;
      border-top: 4px solid #0d549b;
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.26);
      z-index: 1210;
    }

    .ds-tour-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }

    .ds-tour-close {
      background: transparent;
      border: none;
      font-size: 20px;
      line-height: 1;
      color: #6b7280;
      cursor: pointer;
      padding: 0 4px;
    }

    .ds-tour-title {
      font-size: 16px;
      font-weight: 700;
      color: #0d549b;
      margin: 0 0 6px;
    }

    .ds-tour-desc {
      font-size: 13px;
      color: #374151;
      line-height: 1.5;
      margin: 0 0 14px;
    }

    .ds-tour-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .ds-tour-nav {
      display: flex;
      gap: 6px;
    }

    .ds-tour-kbd {
      margin-top: 10px;
      font-size: 11px;
      color: #6b7280;
      text-align: right;
    }
  `,
})
export class ProductTourOverlayComponent {
  protected readonly state = inject(DebugSimStateService);
  private readonly api = inject(DebugSimApiService);
  private readonly router = inject(Router);

  protected readonly rect = signal<SpotlightRect | null>(null);
  protected readonly tooltipPos = signal<{ top: number; left: number }>({ top: 120, left: 24 });

  protected readonly currentStep = this.state.currentTourStep;
  protected readonly stepIndex = this.state.tourStepIndex;
  protected readonly totalSteps = computed(() => this.state.tourSteps().length);
  protected readonly isLast = computed(() => this.stepIndex() >= this.totalSteps() - 1);

  private measureTimer: number | null = null;

  constructor() {
    effect(() => {
      const active = this.state.tourActive();
      const step = this.state.currentTourStep();
      if (!active || !step) {
        this.rect.set(null);
        this.clearTimer();
        return;
      }
      void this.navigateAndHighlight(step.scope, step.selector, step.workspaceTab);
    });
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    if (!this.state.tourActive()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.state.closeTour();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.state.nextTourStep();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.state.prevTourStep();
    }
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  protected onViewportChange(): void {
    const step = this.state.currentTourStep();
    if (this.state.tourActive() && step) {
      this.measureElement(step.selector);
    }
  }

  private async navigateAndHighlight(
    scope: 'DASHBOARD' | 'WORKSPACE',
    selector: string,
    workspaceTab?: string,
  ): Promise<void> {
    this.clearTimer();
    const url = this.router.url;

    if (scope === 'DASHBOARD' && !url.startsWith('/debugsim?') && url !== '/debugsim') {
      await this.router.navigate(['/debugsim']);
    } else if (scope === 'WORKSPACE') {
      const isInWorkspace = /\/debugsim\/scenarios\/[^/]+\/workspace/.test(url);
      if (!isInWorkspace) {
        const scenarioId = await this.resolveWorkspaceScenarioId();
        if (scenarioId) {
          await this.router.navigate(['/debugsim/scenarios', scenarioId, 'workspace'], {
            queryParams: workspaceTab ? { tab: workspaceTab } : undefined,
          });
        }
      } else if (workspaceTab) {
        await this.router.navigate([], {
          queryParams: { tab: workspaceTab },
          queryParamsHandling: 'merge',
        });
      }
    }

    this.scheduleMeasure(selector, 0);
  }

  private async resolveWorkspaceScenarioId(): Promise<string | null> {
    const fromBreadcrumb = this.state.breadcrumbScenarioId();
    if (fromBreadcrumb) return fromBreadcrumb;
    const lastActive = this.state.preferences().lastActiveScenarioId;
    if (lastActive) return lastActive;
    const fallback = this.state.tourScenarioFallbackId();
    if (fallback) return fallback;
    try {
      const scenarios = await firstValueFrom(this.api.getScenarios());
      if (scenarios.length > 0) {
        this.state.setTourScenarioFallback(scenarios[0].id);
        return scenarios[0].id;
      }
    } catch {
      return null;
    }
    return null;
  }

  private scheduleMeasure(selector: string, attempt: number): void {
    this.measureTimer = window.setTimeout(() => {
      const found = this.measureElement(selector);
      if (!found && attempt < 8) {
        this.scheduleMeasure(selector, attempt + 1);
      }
    }, attempt === 0 ? 120 : 160);
  }

  private measureElement(selector: string): boolean {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) {
      this.rect.set(null);
      this.tooltipPos.set({
        top: Math.max(80, Math.round(window.innerHeight / 2 - 110)),
        left: Math.max(12, Math.round(window.innerWidth / 2 - 180)),
      });
      return false;
    }

    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    const bounds = el.getBoundingClientRect();
    const pad = 6;
    const top = Math.max(0, bounds.top - pad);
    const left = Math.max(0, bounds.left - pad);
    const width = Math.min(window.innerWidth - left, bounds.width + pad * 2);
    const height = Math.min(window.innerHeight - top, bounds.height + pad * 2);
    this.rect.set({ top, left, width, height });

    const tooltipWidth = Math.min(360, window.innerWidth - 24);
    const tooltipHeight = 200;
    const spaceBelow = window.innerHeight - (top + height);
    let tTop =
      spaceBelow >= tooltipHeight + 16
        ? top + height + 14
        : top >= tooltipHeight + 16
          ? top - tooltipHeight - 14
          : Math.max(16, window.innerHeight - tooltipHeight - 16);
    tTop = Math.max(16, Math.min(window.innerHeight - tooltipHeight - 12, tTop));
    const tLeft = Math.max(12, Math.min(window.innerWidth - tooltipWidth - 12, left));
    this.tooltipPos.set({ top: tTop, left: tLeft });
    return true;
  }

  private clearTimer(): void {
    if (this.measureTimer !== null) {
      window.clearTimeout(this.measureTimer);
      this.measureTimer = null;
    }
  }
}
