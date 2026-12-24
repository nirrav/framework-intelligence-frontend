import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import {
  IncidentSearchParams,
  SearchResponse,
} from '../../core/models/incident-platform.models';
import { DeveloperApiService } from '../../core/services/developer-api.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-incident-explorer',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Incident Explorer</h1>
          <p class="page-subtitle">
            Search the centralized repository of published incidents, root causes, and resolutions.
          </p>
        </div>
        <a class="btn btn-secondary" routerLink="/developer/mentor">Ask Developer Mentor</a>
      </div>

      <section class="card">
        <div class="card-body">
          <form class="explorer-form" (ngSubmit)="runSearch(0)">
            <div class="search-row">
              <input
                type="search"
                class="input"
                name="query"
                placeholder="Search NullPointerException, transaction rollback, batch processing, JSP..."
                aria-label="Search published incidents"
                [(ngModel)]="query"
              />
              <button type="submit" class="btn btn-primary">Search</button>
              <button type="button" class="btn btn-secondary" (click)="clearFilters()">Clear</button>
            </div>

            <div class="filters-grid">
              <input
                type="text"
                class="input"
                name="technology"
                placeholder="Technology (e.g. SPRING_BOOT)"
                aria-label="Filter by technology"
                [(ngModel)]="technology"
              />
              <input
                type="text"
                class="input"
                name="category"
                placeholder="Category"
                aria-label="Filter by category"
                [(ngModel)]="category"
              />
              <select
                class="select"
                name="difficulty"
                aria-label="Filter by difficulty"
                [(ngModel)]="difficulty"
              >
                <option value="">All difficulties</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
                <option value="EXPERT">Expert</option>
              </select>
              <input
                type="text"
                class="input"
                name="tags"
                placeholder="Tags (comma-separated)"
                aria-label="Filter by tags"
                [(ngModel)]="tagsInput"
              />
              <select
                class="select"
                name="sortBy"
                aria-label="Sort results"
                [(ngModel)]="sortBy"
                (ngModelChange)="runSearch(0)"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="updated">Sort: Recently Updated</option>
                <option value="title">Sort: Title</option>
              </select>
            </div>
          </form>
        </div>
      </section>

      @if (errorMessage()) {
        <div class="alert alert-danger" role="alert">{{ errorMessage() }}</div>
      }

      @if (loading()) {
        <app-loading-state message="Searching published incidents..."></app-loading-state>
      } @else if (response(); as res) {
        <div class="results-meta flex items-center justify-between gap-3 wrap">
          <div class="text-secondary">
            <strong>{{ res.totalHits }}</strong> published incident(s) found
            @if (res.searchEngine) {
              · Engine: <span class="mono">{{ res.searchEngine }}</span>
            }
          </div>
          @if (res.expandedConcepts.length > 0) {
            <div class="flex items-center gap-2 wrap">
              <span class="text-small text-muted">Expanded concepts:</span>
              @for (c of res.expandedConcepts; track c) {
                <span class="tag">{{ c }}</span>
              }
            </div>
          }
        </div>

        @if (res.results.length === 0) {
          <app-empty-state
            title="No matching incidents"
            message="Try broader keywords or clear one or more filters."
          ></app-empty-state>
        } @else {
          <div class="results-list">
            @for (item of res.results; track item.incidentId) {
              <article class="card result-card">
                <div class="card-body">
                  <div class="flex items-center justify-between gap-3 wrap">
                    <div>
                      <a
                        class="result-title"
                        [routerLink]="['/developer/incidents', item.incidentId]"
                      >
                        {{ item.title }}
                      </a>
                      <div class="text-small text-muted mono mt-2">{{ item.incidentId }}</div>
                    </div>
                    <div class="flex items-center gap-2 wrap">
                      <app-status-badge [label]="item.technology" tone="info"></app-status-badge>
                      @if (item.category) {
                        <app-status-badge [label]="item.category" tone="neutral"></app-status-badge>
                      }
                      @if (item.difficulty) {
                        <app-status-badge [label]="item.difficulty" tone="warning"></app-status-badge>
                      }
                      @if (item.relevanceScore > 0) {
                        <span class="code-chip">Score: {{ item.relevanceScore.toFixed(2) }}</span>
                      }
                    </div>
                  </div>

                  @if (item.snippet) {
                    <p class="result-snippet mt-3">{{ item.snippet }}</p>
                  }

                  @if (item.matchExplanation) {
                    <p class="text-small text-secondary mt-2">
                      <strong>Match:</strong> {{ item.matchExplanation }}
                    </p>
                  }

                  <div class="flex items-center justify-between gap-3 wrap mt-3">
                    <div class="flex gap-2 wrap">
                      @for (field of item.matchedFields; track field) {
                        <span class="tag">Matched: {{ field }}</span>
                      }
                      @for (tag of item.tags; track tag) {
                        <span class="code-chip">{{ tag }}</span>
                      }
                    </div>
                    <a
                      class="btn btn-secondary btn-sm"
                      [routerLink]="['/developer/incidents', item.incidentId]"
                    >
                      View Details →
                    </a>
                  </div>
                </div>
              </article>
            }
          </div>

          <div class="pagination flex items-center justify-between gap-3 wrap">
            <span class="text-secondary text-small">
              Page {{ res.page + 1 }} of {{ totalPages() }}
            </span>
            <div class="flex gap-2">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="res.page <= 0"
                (click)="runSearch(res.page - 1)"
              >
                ← Previous
              </button>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                [disabled]="res.page + 1 >= totalPages()"
                (click)="runSearch(res.page + 1)"
              >
                Next →
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .explorer-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .search-row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .search-row .input {
      flex: 1;
      min-width: 240px;
    }

    .filters-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
    }

    .results-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .result-card:hover {
      border-color: #0f766e;
    }

    .result-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--fie-text);
      text-decoration: none;
    }

    .result-title:hover {
      color: #0f766e;
      text-decoration: underline;
    }

    .result-snippet {
      font-size: 13.5px;
      color: var(--fie-text-secondary);
      line-height: 1.5;
    }
  `,
})
export class IncidentExplorerComponent implements OnInit, OnDestroy {
  private readonly developerApi = inject(DeveloperApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected query = '';
  protected technology = '';
  protected category = '';
  protected difficulty = '';
  protected tagsInput = '';
  protected sortBy = 'relevance';
  protected pageSize = 10;

  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly response = signal<SearchResponse | null>(null);

  protected readonly totalPages = computed(() => {
    const r = this.response();
    if (!r || r.size <= 0) return 1;
    return Math.max(1, Math.ceil(r.totalHits / r.size));
  });

  private readonly search$ = new Subject<IncidentSearchParams>();
  private readonly subs = new Subscription();

  ngOnInit(): void {
    this.subs.add(
      this.search$
        .pipe(
          switchMap((params) => {
            this.loading.set(true);
            this.errorMessage.set(null);
            const hasQuery = !!params.q?.trim();
            const req$ = hasQuery
              ? this.developerApi.searchIncidents(params)
              : this.developerApi.listIncidents(params);
            return req$.pipe(
              catchError((err) => {
                this.errorMessage.set(err?.message ?? 'Search request failed.');
                return of(null);
              }),
            );
          }),
        )
        .subscribe((res) => {
          this.response.set(res);
          this.loading.set(false);
        }),
    );

    const qp = this.route.snapshot.queryParamMap;
    this.query = qp.get('q') ?? '';
    this.technology = qp.get('technology') ?? '';
    this.category = qp.get('category') ?? '';
    this.difficulty = qp.get('difficulty') ?? '';
    this.tagsInput = qp.get('tags') ?? '';
    this.sortBy = qp.get('sortBy') ?? 'relevance';
    const initialPage = Number(qp.get('page') ?? 0) || 0;
    this.runSearch(initialPage, false);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  protected runSearch(page: number, updateUrl = true): void {
    const tags = this.tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const params: IncidentSearchParams = {
      q: this.query.trim() || undefined,
      technology: this.technology.trim() || undefined,
      category: this.category.trim() || undefined,
      difficulty: this.difficulty || undefined,
      tags: tags.length > 0 ? tags : undefined,
      sortBy: this.sortBy,
      page: Math.max(0, page),
      size: this.pageSize,
    };

    if (updateUrl) {
      void this.router.navigate([], {
        queryParams: {
          q: params.q ?? null,
          technology: params.technology ?? null,
          category: params.category ?? null,
          difficulty: params.difficulty ?? null,
          tags: tags.length > 0 ? tags.join(',') : null,
          sortBy: params.sortBy !== 'relevance' ? params.sortBy : null,
          page: page > 0 ? page : null,
        },
        replaceUrl: true,
      });
    }

    this.search$.next(params);
  }

  protected clearFilters(): void {
    this.query = '';
    this.technology = '';
    this.category = '';
    this.difficulty = '';
    this.tagsInput = '';
    this.sortBy = 'relevance';
    this.runSearch(0);
  }
}
