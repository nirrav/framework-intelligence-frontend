import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  EvaluationReport,
  formatDifficultyLabel,
  formatDuration,
  formatTrackLabel,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { HelpPopoverComponent } from '../shared/help-popover.component';
import { ScoreBreakdownChartComponent } from './score-breakdown-chart.component';

@Component({
  selector: 'app-ds-final-report',
  imports: [RouterLink, HelpPopoverComponent, ScoreBreakdownChartComponent],
  template: `
    @if (loading()) {
      <div class="ds-loading-row">
        <span class="ds-spinner"></span>
        <span>Loading evaluation report...</span>
      </div>
    } @else if (report(); as r) {
      <div class="ds-report">
        <!-- 1. Result Header Card -->
        <section class="ds-rep-hero ds-card">
          <div class="ds-rep-hero-left">
            <span class="ds-badge ds-badge-success">Investigation completed.</span>
            <h1>{{ r.scenarioTitle }}</h1>
            <div class="ds-rep-badges">
              <span class="ds-badge ds-badge-info">{{ trackLabel(r.technology) }}</span>
              <span class="ds-badge">{{ diffLabel(r.difficulty) }}</span>
              <span
                class="ds-badge"
                [class.ds-badge-success]="r.isRootCauseCorrect"
                [class.ds-badge-error]="!r.isRootCauseCorrect"
              >
                Root Cause: {{ r.isRootCauseCorrect ? 'Correct' : 'Needs Review' }}
              </span>
              <span
                class="ds-badge"
                [class.ds-badge-success]="r.isResolutionCorrect"
                [class.ds-badge-warning]="!r.isResolutionCorrect"
              >
                Recommended Fix: {{ r.isResolutionCorrect ? 'Sound Fix' : 'Revise Fix' }}
              </span>
              <span class="ds-badge ds-badge-brand">
                Summary Quality: {{ r.summaryEvaluation?.totalScore ?? r.score.summaryScore }}/5
              </span>
            </div>
            <div class="ds-rep-stats">
              <span>Time: <strong>{{ formatTime(r.timeSpentSeconds) }}</strong></span>
              <span>Hints used: <strong>{{ r.hintsUsed }}</strong></span>
              <span>
                Hidden evidence unlocked:
                <strong>{{ r.unlockedEvidenceCount }}/{{ r.totalHiddenEvidenceCount }}</strong>
              </span>
            </div>
          </div>

          <div class="ds-score-box">
            <span class="ds-score-label">FINAL SCORE</span>
            <strong class="ds-score-num">{{ r.score.totalScore }}<span>/100</span></strong>
          </div>
        </section>

        <!-- 2. Two-Column Summary Cards -->
        <div class="ds-rep-2col">
          <section class="ds-card ds-rep-card">
            <h2 class="ds-h-success">What was identified correctly</h2>
            <ul class="ds-rep-list">
              @for (item of positiveFindings(); track item) {
                <li>{{ item }}</li>
              } @empty {
                <li class="ds-muted">Review the learning takeaways below for next time.</li>
              }
            </ul>
          </section>

          <section class="ds-card ds-rep-card">
            <h2 class="ds-h-warn">What was missed</h2>
            <ul class="ds-rep-list">
              @for (item of missedFindings(); track item) {
                <li>{{ item }}</li>
              } @empty {
                <li class="ds-muted">Great work — no major evidence or assumptions missed.</li>
              }
            </ul>
          </section>
        </div>

        <!-- 3. Summary Evaluation Card (5 marks) -->
        @if (r.summaryEvaluation; as se) {
          <section class="ds-card ds-rep-card">
            <div class="ds-sec-head">
              <h2>Final Investigation Summary Evaluation ({{ se.totalScore }}/5 Marks)</h2>
              <app-ds-help-popover topicId="scoring"></app-ds-help-popover>
            </div>
            <div class="ds-summary-badges">
              <span class="ds-badge" [class.ds-badge-success]="se.breakdown.rootCauseExplanation > 0">
                Root Cause Explanation: {{ se.breakdown.rootCauseExplanation }}/1
              </span>
              <span class="ds-badge" [class.ds-badge-success]="se.breakdown.technicalEvidence > 0">
                Technical Evidence: {{ se.breakdown.technicalEvidence }}/1
              </span>
              <span class="ds-badge" [class.ds-badge-success]="se.breakdown.sourceCodePrecision > 0">
                Source Code Precision: {{ se.breakdown.sourceCodePrecision }}/1
              </span>
              <span class="ds-badge" [class.ds-badge-success]="se.breakdown.technicalTerminology > 0">
                Technical Terminology: {{ se.breakdown.technicalTerminology }}/1
              </span>
              <span class="ds-badge" [class.ds-badge-success]="se.breakdown.fixAndPrevention > 0">
                Fix &amp; Prevention: {{ se.breakdown.fixAndPrevention }}/1
              </span>
            </div>

            <div class="ds-rep-2col ds-mt">
              <div>
                <h3>Correct technical concepts identified</h3>
                <ul class="ds-rep-list">
                  @for (c of se.correctConceptsIdentified; track c) {
                    <li>{{ c }}</li>
                  } @empty {
                    <li class="ds-muted">None detected.</li>
                  }
                </ul>
                <h3 class="ds-mt">Relevant evidence referenced</h3>
                <ul class="ds-rep-list">
                  @for (e of se.evidenceReferenced; track e) {
                    <li>{{ e }}</li>
                  } @empty {
                    <li class="ds-muted">None detected.</li>
                  }
                </ul>
              </div>
              <div>
                <h3>Missing details &amp; suggestions</h3>
                <ul class="ds-rep-list">
                  @for (m of se.missingTechnicalDetails; track m) {
                    <li>{{ m }}</li>
                  }
                  @for (s of se.suggestions; track s) {
                    <li>{{ s }}</li>
                  }
                  @for (bad of se.incorrectAssumptions; track bad) {
                    <li class="ds-err-item">{{ bad }}</li>
                  }
                </ul>
              </div>
            </div>
          </section>
        }

        <!-- 4. Learning Takeaways -->
        <section class="ds-card ds-rep-card">
          <h2>Learning Takeaways</h2>
          <div class="ds-takeaway">
            <h3>Actual Root Cause</h3>
            <p>{{ r.rootCauseExplanation }}</p>
          </div>
          <div class="ds-takeaway">
            <h3>Recommended Solution</h3>
            <p>{{ r.expectedResolution }}</p>
          </div>
          @if (r.preventiveRecommendations.length > 0) {
            <div class="ds-takeaway">
              <h3>What You Should Remember</h3>
              <ul class="ds-rep-list">
                @for (rec of r.preventiveRecommendations; track rec) {
                  <li>{{ rec }}</li>
                }
              </ul>
            </div>
          }
        </section>

        <!-- 5. Expandable: Recommended Investigation Path -->
        <section class="ds-card ds-expand">
          <button
            type="button"
            class="ds-expand-btn"
            [attr.aria-expanded]="pathOpen()"
            (click)="pathOpen.update((v) => !v)"
          >
            <span>View Recommended Investigation Path</span>
            <span>{{ pathOpen() ? '▲ Hide' : '▼ Expand' }}</span>
          </button>
          @if (pathOpen()) {
            <div class="ds-expand-body ds-rep-2col">
              <div>
                <h3>YOUR INVESTIGATION</h3>
                <ol class="ds-rep-list">
                  @for (step of r.learnerInvestigationSteps; track $index) {
                    <li>{{ step }}</li>
                  } @empty {
                    <li class="ds-muted">No recorded steps.</li>
                  }
                </ol>
              </div>
              <div>
                <h3>RECOMMENDED INVESTIGATION</h3>
                <ol class="ds-rep-list">
                  @for (step of r.recommendedInvestigationSteps; track $index) {
                    <li>{{ step }}</li>
                  }
                </ol>
              </div>
            </div>
          }
        </section>

        <!-- 6. Expandable: Score Breakdown -->
        <section class="ds-card ds-expand">
          <button
            type="button"
            class="ds-expand-btn"
            [attr.aria-expanded]="breakdownOpen()"
            (click)="breakdownOpen.update((v) => !v)"
          >
            <span>View Score Breakdown (100 Marks Total)</span>
            <span>{{ breakdownOpen() ? '▲ Hide' : '▼ Expand' }}</span>
          </button>
          @if (breakdownOpen()) {
            <div class="ds-expand-body">
              <div class="ds-rep-2col">
                <table class="ds-score-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>Root Cause Identification</td><td>{{ r.score.rootCauseScore }}</td></tr>
                    <tr><td>Hypothesis Evaluation</td><td>{{ r.score.hypothesisScore }}</td></tr>
                    <tr><td>Evidence Selection</td><td>{{ r.score.evidenceScore }}</td></tr>
                    <tr><td>Edge Cases</td><td>{{ r.score.edgeCaseScore }}</td></tr>
                    <tr><td>Resolution</td><td>{{ r.score.resolutionScore }}</td></tr>
                    <tr><td>Investigation Methodology</td><td>{{ r.score.methodologyScore }}</td></tr>
                    <tr><td>Written Summary</td><td>{{ r.score.summaryScore }}</td></tr>
                    <tr class="ds-penalty"><td>Hint Penalty</td><td>-{{ r.score.hintPenalty }}</td></tr>
                    <tr class="ds-total"><td><strong>Total Score</strong></td><td><strong>{{ r.score.totalScore }}/100</strong></td></tr>
                  </tbody>
                </table>

                <app-ds-score-breakdown-chart [score]="r.score"></app-ds-score-breakdown-chart>
              </div>

              @if (r.score.notes.length > 0) {
                <ul class="ds-rep-list ds-mt">
                  @for (n of r.score.notes; track n) {
                    <li class="ds-muted">{{ n }}</li>
                  }
                </ul>
              }
            </div>
          }
        </section>

        <!-- 7. Action Row -->
        <div class="ds-rep-actions no-print">
          <a
            class="ds-btn ds-btn-secondary"
            [routerLink]="['/debugsim/scenarios', r.scenarioId, 'workspace']"
            [queryParams]="previewQuery()"
          >
            Review Investigation
          </a>
          <button type="button" class="ds-btn ds-btn-secondary" (click)="printReport()">
            Print / Save PDF
          </button>
          <a class="ds-btn ds-btn-navy" routerLink="/debugsim/technologies">
            Try Another Scenario
          </a>
          <a class="ds-btn ds-btn-primary" routerLink="/debugsim">
            Back to Dashboard
          </a>
        </div>
      </div>
    } @else {
      <div class="ds-alert ds-alert-error">No evaluation report found for this scenario.</div>
    }
  `,
  styles: `
    .ds-loading-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 20px;
      color: #4b5563;
    }

    .ds-report {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 1040px;
      margin: 0 auto;
    }

    .ds-rep-hero {
      padding: 24px 26px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      border-left: 6px solid #b0cb1f;
    }

    .ds-rep-hero-left {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ds-rep-hero-left h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 800;
      color: #0d549b;
    }

    .ds-rep-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-rep-stats {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      font-size: 13px;
      color: #374151;
    }

    .ds-score-box {
      background: #0d549b;
      color: #ffffff;
      border-radius: 12px;
      padding: 16px 24px;
      text-align: center;
      min-width: 160px;
    }

    .ds-score-label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #b0cb1f;
    }

    .ds-score-num {
      font-size: 38px;
      font-weight: 800;
      line-height: 1.1;
    }

    .ds-score-num span {
      font-size: 18px;
      opacity: 0.8;
    }

    .ds-rep-2col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 820px) {
      .ds-rep-2col {
        grid-template-columns: 1fr;
      }
    }

    .ds-rep-card {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ds-rep-card h2 {
      margin: 0;
      font-size: 16.5px;
      font-weight: 700;
      color: #0d549b;
    }

    .ds-rep-card h3 {
      margin: 0 0 6px;
      font-size: 13.5px;
      font-weight: 700;
      color: #111827;
    }

    .ds-h-success {
      color: #166534 !important;
    }

    .ds-h-warn {
      color: #92400e !important;
    }

    .ds-sec-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ds-summary-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-rep-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 13.5px;
      color: #374151;
    }

    .ds-err-item {
      color: #991b1b;
      font-weight: 600;
    }

    .ds-takeaway p {
      margin: 0;
      color: #374151;
      font-size: 13.5px;
      line-height: 1.55;
    }

    .ds-expand {
      overflow: hidden;
    }

    .ds-expand-btn {
      width: 100%;
      padding: 14px 20px;
      border: none;
      background: #f5f6f8;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 14px;
      font-weight: 700;
      color: #0d549b;
      cursor: pointer;
    }

    .ds-expand-body {
      padding: 18px 20px;
      border-top: 1px solid #e5e7eb;
    }

    .ds-score-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
    }

    .ds-score-table th,
    .ds-score-table td {
      padding: 8px 10px;
      border-bottom: 1px solid #e5e7eb;
      text-align: left;
    }

    .ds-score-table th:last-child,
    .ds-score-table td:last-child {
      text-align: right;
    }

    .ds-penalty td {
      color: #991b1b;
    }

    .ds-total td {
      background: #eef5fc;
      color: #0d549b;
      border-bottom: none;
    }

    .ds-rep-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
      padding-top: 6px;
    }

    .ds-mt {
      margin-top: 12px;
    }

    .ds-muted {
      color: #6b7280;
    }
  `,
})
export class FinalReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DebugSimApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly report = signal<EvaluationReport | null>(null);
  protected readonly pathOpen = signal(false);
  protected readonly breakdownOpen = signal(true);
  private isPreview = false;

  protected readonly previewQuery = computed(() => (this.isPreview ? { preview: 'true' } : null));

  protected readonly positiveFindings = computed(() => {
    const r = this.report();
    if (!r) return [];
    const out: string[] = [];
    if (r.isRootCauseCorrect) out.push('Correctly identified the primary root cause.');
    if (r.isResolutionCorrect) out.push('Proposed a sound, targeted resolution.');
    if (r.unlockedEvidenceCount > 0) {
      out.push(`Unlocked ${r.unlockedEvidenceCount} hidden diagnostic clue(s).`);
    }
    for (const h of r.correctlyRejectedHypotheses ?? []) {
      out.push(`Correctly rejected false lead: ${h}`);
    }
    return out;
  });

  protected readonly missedFindings = computed(() => {
    const r = this.report();
    if (!r) return [];
    const out: string[] = [];
    for (const t of r.missedEvidenceTitles ?? []) {
      out.push(`Missed hidden evidence: ${t}`);
    }
    for (const bad of r.incorrectAssumptions ?? []) {
      out.push(`Assumption issue: ${bad}`);
    }
    return out;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const scenarioId = params.get('id') ?? '';
      this.isPreview = this.route.snapshot.queryParamMap.get('preview') === 'true';
      this.loading.set(true);
      this.api.getReport(scenarioId, this.isPreview).subscribe({
        next: (rep) => {
          this.report.set(rep);
          this.loading.set(false);
          this.state.setHeaderContext({
            backTarget: ['/debugsim'],
            breadcrumbIndex: 4,
            tech: rep.technology,
            scenarioId: rep.scenarioId,
            previewMode: this.isPreview,
          });
        },
        error: (err) => {
          this.loading.set(false);
          this.notifications.error('Report unavailable', err?.message ?? 'Submit the investigation first.');
        },
      });
    });
  }

  protected printReport(): void {
    window.print();
  }

  protected trackLabel(t: string): string {
    return formatTrackLabel(t);
  }

  protected diffLabel(d: string): string {
    return formatDifficultyLabel(d);
  }

  protected formatTime(sec: number): string {
    return formatDuration(sec);
  }
}
