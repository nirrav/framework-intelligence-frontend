import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import {
  DIFFICULTY_LEVELS,
  DifficultyLevel,
  ScenarioSummary,
  TrackMetadata,
  formatDifficultyLabel,
  formatTrackLabel,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';

interface FilterQuery {
  tech: string;
  difficulty: DifficultyLevel | null;
  search: string;
}

@Component({
  selector: 'app-ds-scenario-select',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="ds-page">
      <div class="ds-page-head">
        <div>
          <h1>{{ activeTrackName() }} Incidents</h1>
          <p>Select an incident scenario to open its briefing and begin investigating.</p>
        </div>
        <div class="ds-track-pills" role="tablist" aria-label="Switch technology track">
          @for (track of tracks(); track track.id) {
            <button
              type="button"
              class="ds-pill"
              role="tab"
              [attr.aria-selected]="track.id === tech()"
              [class.active]="track.id === tech()"
              (click)="switchTrack(track.id)"
            >
              {{ track.name }}
            </button>
          }
        </div>
      </div>

      <section class="ds-filter-bar ds-card" data-tour="difficulty-selection">
        <div class="ds-diff-group" role="group" aria-label="Filter by difficulty">
          <button
            type="button"
            class="ds-diff-btn"
            [class.active]="selectedDifficulty() === null"
            (click)="setDifficulty(null)"
          >
            All ({{ totalForTrack() }})
          </button>
          @for (diff of difficulties; track diff) {
            <button
              type="button"
              class="ds-diff-btn"
              [class.active]="selectedDifficulty() === diff"
              (click)="setDifficulty(diff)"
            >
              {{ diffLabel(diff) }}
            </button>
          }
        </div>

        <input
          type="search"
          class="ds-input ds-search"
          placeholder="Search scenarios by title..."
          aria-label="Search scenarios by title"
          [ngModel]="searchText()"
          (ngModelChange)="onSearchChange($event)"
        />
      </section>

      @if (loading()) {
        <div class="ds-loading-row">
          <span class="ds-spinner"></span>
          <span>Filtering scenarios...</span>
        </div>
      } @else if (scenarios().length === 0) {
        <div class="ds-empty ds-card">
          <p>No published scenarios match your current filters.</p>
          <button type="button" class="ds-btn ds-btn-secondary" (click)="clearFilters()">
            Clear Filters
          </button>
        </div>
      } @else {
        <div class="ds-scenario-grid" data-tour="scenario-selection">
          @for (sc of scenarios(); track sc.id) {
            <article class="ds-scenario-card ds-card">
              <div class="ds-sc-meta">
                <span class="ds-badge ds-badge-info">{{ trackLabel(sc.technology) }}</span>
                <span class="ds-badge">{{ diffLabel(sc.difficulty) }}</span>
                <span class="ds-badge">~{{ sc.estimatedMinutes }} min</span>
                @if (sc.sessionStatus === 'COMPLETED') {
                  <span class="ds-badge ds-badge-success">
                    Completed ({{ sc.totalScore ?? 0 }}/100)
                  </span>
                } @else if (sc.sessionStatus === 'IN_PROGRESS') {
                  <span class="ds-badge ds-badge-warning">In Progress</span>
                }
              </div>

              <h2 class="ds-sc-title">{{ sc.title }}</h2>
              <p class="ds-sc-desc">{{ sc.plainDescription || sc.shortDescription }}</p>

              <div class="ds-sc-footer">
                @if (sc.sessionStatus === 'IN_PROGRESS') {
                  <a
                    class="ds-btn ds-btn-primary"
                    [routerLink]="['/debugsim/scenarios', sc.id, 'workspace']"
                  >
                    Continue
                  </a>
                } @else {
                  <a
                    class="ds-btn ds-btn-navy"
                    [routerLink]="['/debugsim/scenarios', sc.id, 'briefing']"
                  >
                    Open Briefing
                  </a>
                }
                @if (sc.sessionStatus === 'COMPLETED') {
                  <a
                    class="ds-btn ds-btn-secondary"
                    [routerLink]="['/debugsim/scenarios', sc.id, 'report']"
                  >
                    View Report
                  </a>
                }
              </div>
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
      gap: 18px;
    }

    .ds-page-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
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
    }

    .ds-track-pills {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-pill {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid #d1d5db;
      background: #ffffff;
      color: #374151;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .ds-pill.active {
      background: #0d549b;
      border-color: #0d549b;
      color: #ffffff;
    }

    .ds-filter-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      flex-wrap: wrap;
    }

    .ds-diff-group {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-diff-btn {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid #d1d5db;
      background: #ffffff;
      color: #374151;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .ds-diff-btn.active {
      background: rgba(176, 203, 31, 0.28);
      border-color: #b0cb1f;
      color: #0d549b;
    }

    .ds-search {
      max-width: 280px;
    }

    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-empty {
      padding: 36px 20px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      color: #4b5563;
    }

    .ds-scenario-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
      gap: 16px;
    }

    .ds-scenario-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ds-sc-meta {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-sc-title {
      font-size: 17px;
      font-weight: 700;
      color: #111827;
      margin: 2px 0 0;
    }

    .ds-sc-desc {
      font-size: 13.5px;
      color: #374151;
      margin: 0;
      flex: 1;
    }

    .ds-sc-footer {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
  `,
})
export class ScenarioSelectComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);

  protected readonly difficulties = DIFFICULTY_LEVELS;
  protected readonly tracks = signal<TrackMetadata[]>([]);
  protected readonly tech = signal<string>('');
  protected readonly selectedDifficulty = signal<DifficultyLevel | null>(null);
  protected readonly searchText = signal('');
  protected readonly scenarios = signal<ScenarioSummary[]>([]);
  protected readonly totalForTrack = signal(0);
  protected readonly loading = signal(true);

  protected readonly activeTrackName = computed(() => {
    const match = this.tracks().find((t) => t.id === this.tech());
    return match ? match.name : formatTrackLabel(this.tech());
  });

  private readonly filterSubject = new Subject<FilterQuery>();
  private readonly subs = new Subscription();

  ngOnInit(): void {
    const savedDiff = this.state.preferences().selectedDifficulty;
    if (savedDiff) {
      this.selectedDifficulty.set(savedDiff);
    }

    this.subs.add(
      this.api
        .getTracks()
        .pipe(catchError(() => of([])))
        .subscribe((tracks) => {
          this.tracks.set(tracks);
          this.state.setTracks(tracks);
        }),
    );

    this.subs.add(
      this.filterSubject
        .pipe(
          debounceTime(180),
          distinctUntilChanged(
            (a, b) => a.tech === b.tech && a.difficulty === b.difficulty && a.search === b.search,
          ),
          switchMap((q) => {
            this.loading.set(true);
            return this.api
              .getScenarios({
                technology: q.tech,
                difficulty: q.difficulty,
                search: q.search,
              })
              .pipe(catchError(() => of([])));
          }),
        )
        .subscribe((list) => {
          this.scenarios.set(list);
          if (!this.selectedDifficulty() && !this.searchText().trim()) {
            this.totalForTrack.set(list.length);
          }
          if (list.length > 0) {
            this.state.setTourScenarioFallback(list[0].id);
          }
          this.loading.set(false);
        }),
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const techParam = params.get('tech') ?? '';
        this.tech.set(techParam);
        this.state.setHeaderContext({
          backTarget: ['/debugsim/technologies'],
          breadcrumbIndex: 1,
          tech: techParam,
          previewMode: false,
        });
        this.api
          .getScenarios({ technology: techParam })
          .pipe(catchError(() => of([])))
          .subscribe((all) => this.totalForTrack.set(all.length));
        this.emitFilter();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected switchTrack(techId: string): void {
    this.state.updatePreferences({ selectedTechnology: techId });
    void this.router.navigate(['/debugsim/tracks', techId]);
  }

  protected setDifficulty(diff: DifficultyLevel | null): void {
    this.selectedDifficulty.set(diff);
    this.state.updatePreferences({ selectedDifficulty: diff });
    this.emitFilter();
  }

  protected onSearchChange(value: string): void {
    this.searchText.set(value);
    this.emitFilter();
  }

  protected clearFilters(): void {
    this.selectedDifficulty.set(null);
    this.searchText.set('');
    this.state.updatePreferences({ selectedDifficulty: null });
    this.emitFilter();
  }

  protected diffLabel(diff: string): string {
    return formatDifficultyLabel(diff);
  }

  protected trackLabel(tech: string): string {
    return formatTrackLabel(tech);
  }

  private emitFilter(): void {
    this.filterSubject.next({
      tech: this.tech(),
      difficulty: this.selectedDifficulty(),
      search: this.searchText(),
    });
  }
}
