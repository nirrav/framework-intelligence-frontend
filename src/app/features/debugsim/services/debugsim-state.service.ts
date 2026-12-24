import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import {
  FONT_SCALE_ORDER,
  FontSizeSetting,
  TourType,
  TrackMetadata,
  UserPreferences,
  WorkspaceTab,
} from '../models/debugsim.models';
import {
  DASHBOARD_TOUR_STEPS,
  TourStep,
  WORKSPACE_TOUR_STEPS,
} from './tour-definitions';
import { DebugSimApiService } from './debugsim-api.service';

const DEFAULT_PREFS: UserPreferences = {
  selectedTechnology: null,
  selectedDifficulty: null,
  lastActiveScenarioId: null,
  guidedMode: true,
  fontSize: 'default',
  onboardingCompleted: false,
  onboardingSkipped: false,
  lastCompletedTutorial: null,
};

@Injectable({ providedIn: 'root' })
export class DebugSimStateService {
  private readonly api = inject(DebugSimApiService);

  private readonly prefsSignal = signal<UserPreferences>({ ...DEFAULT_PREFS });
  private readonly prefsLoadedSignal = signal(false);
  private readonly tracksSignal = signal<TrackMetadata[]>([]);
  private readonly backTargetSignal = signal<string[] | null>(null);
  private readonly breadcrumbIndexSignal = signal<number | null>(null);
  private readonly breadcrumbScenarioIdSignal = signal<string | null>(null);
  private readonly breadcrumbTechSignal = signal<string | null>(null);
  private readonly activeWorkspaceTabSignal = signal<WorkspaceTab>('CODE');
  private readonly previewModeSignal = signal(false);

  // Tour & Onboarding state
  private readonly tourActiveSignal = signal(false);
  private readonly tourTypeSignal = signal<TourType>('COMPLETE');
  private readonly tourStepIndexSignal = signal(0);
  private readonly welcomeOpenSignal = signal(false);
  private readonly tourScenarioFallbackIdSignal = signal<string | null>(null);

  readonly preferences = this.prefsSignal.asReadonly();
  readonly prefsLoaded = this.prefsLoadedSignal.asReadonly();
  readonly tracks = this.tracksSignal.asReadonly();
  readonly backTarget = this.backTargetSignal.asReadonly();
  readonly breadcrumbIndex = this.breadcrumbIndexSignal.asReadonly();
  readonly breadcrumbScenarioId = this.breadcrumbScenarioIdSignal.asReadonly();
  readonly breadcrumbTech = this.breadcrumbTechSignal.asReadonly();
  readonly activeWorkspaceTab = this.activeWorkspaceTabSignal.asReadonly();
  readonly previewMode = this.previewModeSignal.asReadonly();

  readonly fontSize = computed<FontSizeSetting>(() => this.prefsSignal().fontSize || 'default');
  readonly guidedMode = computed<boolean>(() => this.prefsSignal().guidedMode ?? true);

  readonly tourActive = this.tourActiveSignal.asReadonly();
  readonly tourType = this.tourTypeSignal.asReadonly();
  readonly tourStepIndex = this.tourStepIndexSignal.asReadonly();
  readonly welcomeOpen = this.welcomeOpenSignal.asReadonly();
  readonly tourScenarioFallbackId = this.tourScenarioFallbackIdSignal.asReadonly();

  readonly tourSteps = computed<readonly TourStep[]>(() => {
    const type = this.tourTypeSignal();
    if (type === 'DASHBOARD') return DASHBOARD_TOUR_STEPS;
    if (type === 'WORKSPACE') return WORKSPACE_TOUR_STEPS;
    return [...DASHBOARD_TOUR_STEPS, ...WORKSPACE_TOUR_STEPS];
  });

  readonly currentTourStep = computed<TourStep | null>(() => {
    if (!this.tourActiveSignal()) return null;
    const steps = this.tourSteps();
    const idx = this.tourStepIndexSignal();
    return steps[idx] ?? null;
  });

  loadPreferences(): Observable<UserPreferences> {
    return this.api.getPreferences().pipe(
      tap((prefs) => {
        this.prefsSignal.set({
          ...DEFAULT_PREFS,
          ...prefs,
          fontSize: this.normalizeFontSize(prefs?.fontSize),
        });
        this.prefsLoadedSignal.set(true);
      }),
      catchError(() => {
        this.prefsLoadedSignal.set(true);
        return of(this.prefsSignal());
      }),
    );
  }

  updatePreferences(patch: Partial<UserPreferences>): void {
    const optimistic = { ...this.prefsSignal(), ...patch };
    this.prefsSignal.set(optimistic);
    this.api
      .updatePreferences(patch)
      .pipe(
        tap((saved) => {
          this.prefsSignal.set({
            ...DEFAULT_PREFS,
            ...saved,
            fontSize: this.normalizeFontSize(saved?.fontSize),
          });
        }),
        catchError(() => of(optimistic)),
      )
      .subscribe();
  }

  setTracks(tracks: TrackMetadata[]): void {
    this.tracksSignal.set(tracks);
  }

  setFontSize(size: FontSizeSetting): void {
    this.updatePreferences({ fontSize: size });
  }

  stepFontSize(delta: -1 | 1): void {
    const idx = FONT_SCALE_ORDER.indexOf(this.fontSize());
    const safeIdx = idx === -1 ? 1 : idx;
    const nextIdx = Math.min(FONT_SCALE_ORDER.length - 1, Math.max(0, safeIdx + delta));
    const next = FONT_SCALE_ORDER[nextIdx];
    if (next !== this.fontSize()) {
      this.setFontSize(next);
    }
  }

  setHeaderContext(ctx: {
    backTarget: string[] | null;
    breadcrumbIndex: number | null;
    tech?: string | null;
    scenarioId?: string | null;
    previewMode?: boolean;
  }): void {
    this.backTargetSignal.set(ctx.backTarget);
    this.breadcrumbIndexSignal.set(ctx.breadcrumbIndex);
    this.breadcrumbTechSignal.set(ctx.tech ?? null);
    this.breadcrumbScenarioIdSignal.set(ctx.scenarioId ?? null);
    this.previewModeSignal.set(ctx.previewMode ?? false);
  }

  setActiveWorkspaceTab(tab: WorkspaceTab): void {
    this.activeWorkspaceTabSignal.set(tab);
  }

  setTourScenarioFallback(scenarioId: string | null): void {
    this.tourScenarioFallbackIdSignal.set(scenarioId);
  }

  maybeShowWelcome(): void {
    const prefs = this.prefsSignal();
    if (this.prefsLoadedSignal() && !prefs.onboardingCompleted && !prefs.onboardingSkipped) {
      this.welcomeOpenSignal.set(true);
    }
  }

  dismissWelcome(skip: boolean): void {
    this.welcomeOpenSignal.set(false);
    if (skip) {
      this.updatePreferences({ onboardingSkipped: true });
    } else {
      this.startTour('COMPLETE');
    }
  }

  startTour(type: TourType): void {
    this.welcomeOpenSignal.set(false);
    this.tourTypeSignal.set(type);
    this.tourStepIndexSignal.set(0);
    this.tourActiveSignal.set(true);
  }

  nextTourStep(): void {
    const total = this.tourSteps().length;
    const next = this.tourStepIndexSignal() + 1;
    if (next >= total) {
      this.completeTour();
    } else {
      this.tourStepIndexSignal.set(next);
    }
  }

  prevTourStep(): void {
    const prev = this.tourStepIndexSignal() - 1;
    if (prev >= 0) {
      this.tourStepIndexSignal.set(prev);
    }
  }

  closeTour(): void {
    this.tourActiveSignal.set(false);
  }

  completeTour(): void {
    const type = this.tourTypeSignal();
    this.tourActiveSignal.set(false);
    this.updatePreferences({
      onboardingCompleted: true,
      lastCompletedTutorial: type,
    });
  }

  resetLocalAfterServerReset(): void {
    this.prefsSignal.set({ ...DEFAULT_PREFS });
    this.welcomeOpenSignal.set(false);
    this.tourActiveSignal.set(false);
    this.previewModeSignal.set(false);
  }

  private normalizeFontSize(val: unknown): FontSizeSetting {
    if (val === 'small' || val === 'default' || val === 'large' || val === 'xlarge') {
      return val;
    }
    return 'default';
  }
}
