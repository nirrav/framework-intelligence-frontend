import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  CODE_LANGUAGES,
  CodeLanguage,
  DIFFICULTY_LEVELS,
  DifficultyLevel,
  EVIDENCE_CATEGORIES,
  EvidenceCategory,
  INCIDENT_SEVERITIES,
  IncidentSeverity,
  LOG_LEVELS,
  LogLevel,
  PublicationStatus,
} from '../../models/debugsim.models';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { DebugSimTrainerApiService } from '../../services/debugsim-trainer-api.service';

interface EditorFile {
  id: string;
  name: string;
  language: CodeLanguage;
  path: string;
  description: string;
  content: string;
  highlightedLines: number[];
}

interface EditorLog {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  stackTrace: string;
}

interface EditorEvidence {
  id: string;
  title: string;
  category: EvidenceCategory;
  summary: string;
  details: string;
  initiallyHidden: boolean;
  unlockActionLabel: string;
}

interface EditorHint {
  id: string;
  level: number;
  title: string;
  content: string;
  scorePenalty: number;
}

interface ScoringWeights {
  rootCauseWeight: number;
  hypothesisWeight: number;
  evidenceWeight: number;
  edgeCaseWeight: number;
  methodologyWeight: number;
  resolutionWeight: number;
  summaryWeight: number;
}

@Component({
  selector: 'app-ds-scenario-editor',
  imports: [FormsModule, RouterLink],
  template: `
    @if (loading()) {
      <div class="ds-loading-row">
        <span class="ds-spinner"></span>
        <span>Loading scenario editor...</span>
      </div>
    } @else {
      <div class="ds-editor-shell">
        <header class="ds-ed-header ds-card">
          <div class="ds-ed-head-left">
            <a class="ds-btn ds-btn-secondary ds-btn-sm" routerLink="/debugsim/trainer">
              ← Back to Trainer Dashboard
            </a>
            <h1>{{ title || 'Scenario Editor' }}</h1>
          </div>
          <div class="ds-ed-head-right">
            <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="preview()">
              Preview
            </button>
            <button
              type="button"
              class="ds-btn ds-btn-primary ds-btn-sm"
              [disabled]="saving()"
              (click)="save(status)"
            >
              {{ saving() ? 'Saving...' : 'Save Scenario' }}
            </button>
          </div>
        </header>

        @if (saveErrors().length > 0) {
          <div class="ds-alert ds-alert-error" role="alert">
            <strong>Validation errors:</strong>
            <ul class="ds-err-list">
              @for (e of saveErrors(); track $index) {
                <li>{{ e }}</li>
              }
            </ul>
          </div>
        }

        <div class="ds-ed-body">
          <nav class="ds-ed-nav ds-card" aria-label="Editor sections">
            @for (sec of sections; track sec.id) {
              <button
                type="button"
                class="ds-ed-nav-btn"
                [class.active]="activeSection() === sec.id"
                (click)="activeSection.set(sec.id)"
              >
                {{ sec.label }}
              </button>
            }
          </nav>

          <section class="ds-ed-panel ds-card">
            @switch (activeSection()) {
              @case (1) {
                <h2>1. Basic Information</h2>
                <div class="ds-form-grid">
                  <div class="ds-field ds-full">
                    <label>Title</label>
                    <input class="ds-input" [(ngModel)]="title" />
                  </div>
                  <div class="ds-field ds-full">
                    <label>Plain Description (learner-friendly)</label>
                    <textarea class="ds-textarea" [(ngModel)]="plainDescription"></textarea>
                  </div>
                  <div class="ds-field ds-full">
                    <label>Short Description</label>
                    <textarea class="ds-textarea" [(ngModel)]="shortDescription"></textarea>
                  </div>
                  <div class="ds-field">
                    <label>Difficulty</label>
                    <select class="ds-select" [(ngModel)]="difficulty">
                      @for (d of difficulties; track d) {
                        <option [value]="d">{{ d }}</option>
                      }
                    </select>
                  </div>
                  <div class="ds-field">
                    <label>Estimated Minutes</label>
                    <input type="number" min="1" class="ds-input" [(ngModel)]="estimatedMinutes" />
                  </div>
                  <div class="ds-field">
                    <label>Status</label>
                    <select class="ds-select" [(ngModel)]="status">
                      <option value="draft">draft</option>
                      <option value="published">published</option>
                    </select>
                  </div>
                </div>
              }

              @case (2) {
                <h2>2. Incident</h2>
                <div class="ds-form-grid">
                  <div class="ds-field">
                    <label>Severity</label>
                    <select class="ds-select" [(ngModel)]="severity">
                      @for (s of severities; track s) {
                        <option [value]="s">{{ s }}</option>
                      }
                    </select>
                  </div>
                  <div class="ds-field">
                    <label>Affected Application</label>
                    <input class="ds-input" [(ngModel)]="affectedApplication" />
                  </div>
                  <div class="ds-field ds-full">
                    <label>Detailed Description</label>
                    <textarea class="ds-textarea" [(ngModel)]="description"></textarea>
                  </div>
                  <div class="ds-field ds-full">
                    <label>Business Impact</label>
                    <textarea class="ds-textarea" [(ngModel)]="businessImpact"></textarea>
                  </div>
                  <div class="ds-field ds-full">
                    <label>Initial Observations (one per line)</label>
                    <textarea class="ds-textarea" [(ngModel)]="initialObservationsText"></textarea>
                  </div>
                </div>
              }

              @case (3) {
                <div class="ds-sec-top">
                  <h2>3. Source Code ({{ sourceFiles.length }} file(s))</h2>
                  <button type="button" class="ds-btn ds-btn-primary ds-btn-sm" (click)="addFile()">
                    + Add File
                  </button>
                </div>
                @for (f of sourceFiles; track f.id; let i = $index) {
                  <div class="ds-item-box">
                    <div class="ds-item-head">
                      <strong>File {{ i + 1 }}: {{ f.name }}</strong>
                      <div class="ds-item-actions">
                        <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" [disabled]="i === 0" (click)="moveFile(i, -1)">↑</button>
                        <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" [disabled]="i === sourceFiles.length - 1" (click)="moveFile(i, 1)">↓</button>
                        <button type="button" class="ds-btn ds-btn-secondary ds-btn-sm" (click)="duplicateFile(i)">Duplicate</button>
                        <button type="button" class="ds-btn ds-btn-danger ds-btn-sm" [disabled]="sourceFiles.length <= 1" (click)="removeFile(i)">Remove</button>
                      </div>
                    </div>
                    <div class="ds-form-grid">
                      <div class="ds-field"><label>ID</label><input class="ds-input ds-mono" [(ngModel)]="f.id" /></div>
                      <div class="ds-field"><label>File Name</label><input class="ds-input" [(ngModel)]="f.name" /></div>
                      <div class="ds-field">
                        <label>Language</label>
                        <select class="ds-select" [(ngModel)]="f.language">
                          @for (l of languages; track l) {
                            <option [value]="l">{{ l }}</option>
                          }
                        </select>
                      </div>
                      <div class="ds-field"><label>Path</label><input class="ds-input ds-mono" [(ngModel)]="f.path" /></div>
                      <div class="ds-field ds-full">
                        <label>Content</label>
                        <textarea class="ds-textarea ds-mono ds-code-box" [(ngModel)]="f.content"></textarea>
                      </div>
                    </div>
                  </div>
                }
              }

              @case (4) {
                <div class="ds-sec-top">
                  <h2>4. Logs ({{ logs.length }})</h2>
                  <button type="button" class="ds-btn ds-btn-primary ds-btn-sm" (click)="addLog()">
                    + Add Log
                  </button>
                </div>
                @for (l of logs; track l.id; let i = $index) {
                  <div class="ds-item-box">
                    <div class="ds-item-head">
                      <strong>Log {{ i + 1 }}</strong>
                      <button type="button" class="ds-btn ds-btn-danger ds-btn-sm" (click)="logs.splice(i, 1)">Remove</button>
                    </div>
                    <div class="ds-form-grid">
                      <div class="ds-field"><label>Timestamp</label><input class="ds-input ds-mono" [(ngModel)]="l.timestamp" /></div>
                      <div class="ds-field">
                        <label>Level</label>
                        <select class="ds-select" [(ngModel)]="l.level">
                          @for (lv of logLevels; track lv) {
                            <option [value]="lv">{{ lv }}</option>
                          }
                        </select>
                      </div>
                      <div class="ds-field ds-full"><label>Source</label><input class="ds-input ds-mono" [(ngModel)]="l.source" /></div>
                      <div class="ds-field ds-full"><label>Message</label><textarea class="ds-textarea" [(ngModel)]="l.message"></textarea></div>
                      <div class="ds-field ds-full"><label>Stack Trace (optional)</label><textarea class="ds-textarea ds-mono" [(ngModel)]="l.stackTrace"></textarea></div>
                    </div>
                  </div>
                }
              }

              @case (5) {
                <div class="ds-sec-top">
                  <h2>5. Evidence ({{ evidence.length }})</h2>
                  <button type="button" class="ds-btn ds-btn-primary ds-btn-sm" (click)="addEvidence()">
                    + Add Evidence
                  </button>
                </div>
                @for (ev of evidence; track ev.id; let i = $index) {
                  <div class="ds-item-box">
                    <div class="ds-item-head">
                      <strong>Evidence {{ i + 1 }}: {{ ev.title }}</strong>
                      <button type="button" class="ds-btn ds-btn-danger ds-btn-sm" [disabled]="evidence.length <= 1" (click)="evidence.splice(i, 1)">Remove</button>
                    </div>
                    <div class="ds-form-grid">
                      <div class="ds-field"><label>Title</label><input class="ds-input" [(ngModel)]="ev.title" /></div>
                      <div class="ds-field">
                        <label>Category</label>
                        <select class="ds-select" [(ngModel)]="ev.category">
                          @for (c of evidenceCategories; track c) {
                            <option [value]="c">{{ c }}</option>
                          }
                        </select>
                      </div>
                      <div class="ds-field ds-full"><label>Summary</label><input class="ds-input" [(ngModel)]="ev.summary" /></div>
                      <div class="ds-field ds-full"><label>Details</label><textarea class="ds-textarea ds-mono" [(ngModel)]="ev.details"></textarea></div>
                      <div class="ds-field">
                        <label class="ds-check-inline">
                          <input type="checkbox" [(ngModel)]="ev.initiallyHidden" />
                          <span>Initially hidden (locked clue)</span>
                        </label>
                      </div>
                      @if (ev.initiallyHidden) {
                        <div class="ds-field">
                          <label>Unlock Action Label</label>
                          <input class="ds-input" [(ngModel)]="ev.unlockActionLabel" />
                        </div>
                      }
                    </div>
                  </div>
                }
              }

              @case (6) {
                <div class="ds-sec-top">
                  <h2>6. Hints ({{ hints.length }}/4)</h2>
                  <button
                    type="button"
                    class="ds-btn ds-btn-primary ds-btn-sm"
                    [disabled]="hints.length >= 4"
                    (click)="addHint()"
                  >
                    + Add Hint
                  </button>
                </div>
                @for (h of hints; track h.id; let i = $index) {
                  <div class="ds-item-box">
                    <div class="ds-item-head">
                      <strong>Level {{ h.level }}</strong>
                      <button type="button" class="ds-btn ds-btn-danger ds-btn-sm" (click)="hints.splice(i, 1)">Remove</button>
                    </div>
                    <div class="ds-form-grid">
                      <div class="ds-field"><label>Title</label><input class="ds-input" [(ngModel)]="h.title" /></div>
                      <div class="ds-field"><label>Score Penalty</label><input type="number" min="0" class="ds-input" [(ngModel)]="h.scorePenalty" /></div>
                      <div class="ds-field ds-full"><label>Content</label><textarea class="ds-textarea" [(ngModel)]="h.content"></textarea></div>
                    </div>
                  </div>
                }
              }

              @case (7) {
                <h2>7. Expected Solution</h2>
                <div class="ds-form-grid">
                  <div class="ds-field ds-full">
                    <label>Root Cause Explanation</label>
                    <textarea class="ds-textarea" [(ngModel)]="rootCauseExplanation"></textarea>
                  </div>
                  <div class="ds-field ds-full">
                    <label>Expected Resolution</label>
                    <textarea class="ds-textarea" [(ngModel)]="expectedResolution"></textarea>
                  </div>
                  <div class="ds-field ds-full">
                    <label>Preventive Recommendations (one per line)</label>
                    <textarea class="ds-textarea" [(ngModel)]="preventiveText"></textarea>
                  </div>
                </div>
              }

              @case (8) {
                <div class="ds-sec-top">
                  <h2>8. Scoring Weights</h2>
                  <span
                    class="ds-badge"
                    [class.ds-badge-success]="scoringTotal() === 100"
                    [class.ds-badge-error]="scoringTotal() !== 100"
                  >
                    Current Total: {{ scoringTotal() }} / 100
                  </span>
                </div>
                <div class="ds-form-grid">
                  <div class="ds-field"><label>Root Cause Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.rootCauseWeight" /></div>
                  <div class="ds-field"><label>Hypothesis Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.hypothesisWeight" /></div>
                  <div class="ds-field"><label>Evidence Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.evidenceWeight" /></div>
                  <div class="ds-field"><label>Edge Case Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.edgeCaseWeight" /></div>
                  <div class="ds-field"><label>Methodology Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.methodologyWeight" /></div>
                  <div class="ds-field"><label>Resolution Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.resolutionWeight" /></div>
                  <div class="ds-field"><label>Summary Weight</label><input type="number" min="0" class="ds-input" [(ngModel)]="weights.summaryWeight" /></div>
                </div>
              }

              @case (9) {
                <h2>9. Preview &amp; Publish</h2>
                <p class="ds-muted">
                  Verify how learners experience this scenario before publishing. Publishing runs full backend validation checks.
                </p>
                <div class="ds-publish-actions">
                  <button type="button" class="ds-btn ds-btn-navy" (click)="preview()">
                    Preview as Learner
                  </button>
                  <button type="button" class="ds-btn ds-btn-secondary" [disabled]="saving()" (click)="save('draft')">
                    Save as Draft
                  </button>
                  <button type="button" class="ds-btn ds-btn-primary" [disabled]="saving()" (click)="save('published')">
                    Publish Scenario
                  </button>
                </div>
              }
            }
          </section>
        </div>
      </div>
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

    .ds-editor-shell {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-ed-header {
      position: sticky;
      top: 60px;
      z-index: 200;
      padding: 12px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      border-left: 5px solid #0d549b;
    }

    .ds-ed-head-left,
    .ds-ed-head-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-ed-header h1 {
      margin: 0;
      font-size: 18px;
      color: #111827;
    }

    .ds-err-list {
      margin: 6px 0 0;
      padding-left: 18px;
    }

    .ds-ed-body {
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }

    @media (max-width: 820px) {
      .ds-ed-body {
        grid-template-columns: 1fr;
      }
    }

    .ds-ed-nav {
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .ds-ed-nav-btn {
      text-align: left;
      border: none;
      background: transparent;
      border-radius: 6px;
      padding: 9px 11px;
      font-size: 13px;
      font-weight: 600;
      color: #374151;
      cursor: pointer;
    }

    .ds-ed-nav-btn:hover {
      background: #f5f6f8;
    }

    .ds-ed-nav-btn.active {
      background: #eef5fc;
      color: #0d549b;
    }

    .ds-ed-panel {
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-ed-panel h2 {
      margin: 0;
      font-size: 18px;
      color: #0d549b;
    }

    .ds-sec-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    @media (max-width: 680px) {
      .ds-form-grid {
        grid-template-columns: 1fr;
      }
    }

    .ds-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .ds-full {
      grid-column: 1 / -1;
    }

    .ds-field label {
      font-size: 12.5px;
      font-weight: 600;
      color: #111827;
    }

    .ds-check-inline {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      padding-top: 22px;
    }

    .ds-item-box {
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 14px;
      background: #fafafa;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ds-item-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-item-actions {
      display: flex;
      gap: 6px;
    }

    .ds-code-box {
      min-height: 180px;
      font-size: 12px;
    }

    .ds-publish-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .ds-muted {
      color: #4b5563;
      margin: 0;
    }
  `,
})
export class ScenarioEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly trainerApi = inject(DebugSimTrainerApiService);
  private readonly state = inject(DebugSimStateService);
  private readonly notifications = inject(NotificationService);

  protected readonly difficulties = DIFFICULTY_LEVELS;
  protected readonly severities = INCIDENT_SEVERITIES;
  protected readonly languages = CODE_LANGUAGES;
  protected readonly logLevels = LOG_LEVELS;
  protected readonly evidenceCategories = EVIDENCE_CATEGORIES;

  protected readonly sections = [
    { id: 1, label: '1. Basic Information' },
    { id: 2, label: '2. Incident' },
    { id: 3, label: '3. Source Code' },
    { id: 4, label: '4. Logs' },
    { id: 5, label: '5. Evidence' },
    { id: 6, label: '6. Hints' },
    { id: 7, label: '7. Expected Solution' },
    { id: 8, label: '8. Scoring' },
    { id: 9, label: '9. Preview & Publish' },
  ];

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly activeSection = signal(1);
  protected readonly saveErrors = signal<string[]>([]);

  private courseId = '';
  private scenarioId = '';
  private basePayload: Record<string, unknown> = {};

  // Form fields
  protected title = '';
  protected plainDescription = '';
  protected shortDescription = '';
  protected difficulty: DifficultyLevel = 'BEGINNER';
  protected estimatedMinutes = 20;
  protected status: PublicationStatus = 'draft';
  protected severity: IncidentSeverity = 'SEV-2';
  protected affectedApplication = '';
  protected description = '';
  protected businessImpact = '';
  protected initialObservationsText = '';
  protected sourceFiles: EditorFile[] = [];
  protected logs: EditorLog[] = [];
  protected evidence: EditorEvidence[] = [];
  protected hints: EditorHint[] = [];
  protected rootCauseExplanation = '';
  protected expectedResolution = '';
  protected preventiveText = '';
  protected weights: ScoringWeights = {
    rootCauseWeight: 25,
    hypothesisWeight: 20,
    evidenceWeight: 20,
    edgeCaseWeight: 10,
    methodologyWeight: 10,
    resolutionWeight: 10,
    summaryWeight: 5,
  };

  protected scoringTotal(): number {
    return (
      Number(this.weights.rootCauseWeight || 0) +
      Number(this.weights.hypothesisWeight || 0) +
      Number(this.weights.evidenceWeight || 0) +
      Number(this.weights.edgeCaseWeight || 0) +
      Number(this.weights.methodologyWeight || 0) +
      Number(this.weights.resolutionWeight || 0) +
      Number(this.weights.summaryWeight || 0)
    );
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.courseId = params.get('cid') ?? '';
      this.scenarioId = params.get('sid') ?? '';
      this.state.setHeaderContext({
        backTarget: ['/debugsim/trainer'],
        breadcrumbIndex: null,
        previewMode: false,
      });
      this.loadScenario();
    });
  }

  protected addFile(): void {
    const idx = this.sourceFiles.length + 1;
    this.sourceFiles.push({
      id: `file-${idx}`,
      name: `NewFile${idx}.java`,
      language: 'java',
      path: `/src/NewFile${idx}.java`,
      description: '',
      content: '// Source code\n',
      highlightedLines: [],
    });
  }

  protected moveFile(idx: number, delta: -1 | 1): void {
    const target = idx + delta;
    if (target < 0 || target >= this.sourceFiles.length) return;
    const copy = [...this.sourceFiles];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    this.sourceFiles = copy;
  }

  protected duplicateFile(idx: number): void {
    const src = this.sourceFiles[idx];
    this.sourceFiles.splice(idx + 1, 0, {
      ...src,
      id: `${src.id}-copy-${Date.now().toString().slice(-3)}`,
      name: `copy-${src.name}`,
    });
  }

  protected removeFile(idx: number): void {
    if (this.sourceFiles.length <= 1) return;
    this.sourceFiles.splice(idx, 1);
  }

  protected addLog(): void {
    this.logs.push({
      id: `log-${Date.now().toString().slice(-4)}`,
      timestamp: '10:00:00',
      level: 'ERROR',
      source: 'Application',
      message: '',
      stackTrace: '',
    });
  }

  protected addEvidence(): void {
    this.evidence.push({
      id: `ev-${Date.now().toString().slice(-4)}`,
      title: 'New Evidence',
      category: 'APPLICATION_LOGS',
      summary: '',
      details: '',
      initiallyHidden: false,
      unlockActionLabel: '',
    });
  }

  protected addHint(): void {
    if (this.hints.length >= 4) return;
    const level = this.hints.length + 1;
    this.hints.push({
      id: `hint-${level}`,
      level,
      title: `Hint ${level}`,
      content: '',
      scorePenalty: level >= 3 ? 2 : 0,
    });
  }

  protected save(nextStatus: PublicationStatus): void {
    if (this.saving()) return;
    this.status = nextStatus;
    this.saving.set(true);
    this.saveErrors.set([]);

    const payload: Record<string, unknown> = {
      ...this.basePayload,
      id: this.scenarioId,
      title: this.title,
      plainDescription: this.plainDescription,
      shortDescription: this.shortDescription,
      difficulty: this.difficulty,
      estimatedMinutes: Number(this.estimatedMinutes) || 20,
      status: nextStatus,
      severity: this.severity,
      affectedApplication: this.affectedApplication,
      description: this.description,
      businessImpact: this.businessImpact,
      initialObservations: this.initialObservationsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      sourceFiles: this.sourceFiles.map((f) => ({ ...f })),
      logs: this.logs.map((l) => ({
        id: l.id,
        timestamp: l.timestamp,
        level: l.level,
        source: l.source,
        message: l.message,
        ...(l.stackTrace.trim() ? { stackTrace: l.stackTrace } : {}),
      })),
      evidence: this.evidence.map((ev) => ({
        id: ev.id,
        title: ev.title,
        category: ev.category,
        summary: ev.summary,
        details: ev.details,
        initiallyHidden: ev.initiallyHidden,
        ...(ev.initiallyHidden && ev.unlockActionLabel.trim()
          ? { unlockActionLabel: ev.unlockActionLabel }
          : {}),
      })),
      hints: this.hints.map((h) => ({ ...h })),
      rootCauseExplanation: this.rootCauseExplanation,
      expectedResolution: this.expectedResolution,
      preventiveRecommendations: this.preventiveText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      scoringWeights: { ...this.weights },
    };

    this.trainerApi
      .updateScenario(this.courseId, this.scenarioId, payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (saved) => {
          this.basePayload = saved.payload ?? payload;
          this.notifications.success('Scenario saved', `Saved as ${nextStatus}.`);
        },
        error: (err) => {
          const details = Array.isArray(err?.details) ? err.details.map(String) : [];
          this.saveErrors.set(details.length > 0 ? details : [err?.message ?? 'Save failed.']);
        },
      });
  }

  protected preview(): void {
    this.trainerApi.createPreviewSession(this.scenarioId).subscribe({
      next: () => {
        void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'workspace'], {
          queryParams: { preview: 'true' },
        });
      },
      error: (err) => this.notifications.error('Preview failed', err?.message ?? 'Unable to open preview.'),
    });
  }

  private loadScenario(): void {
    this.loading.set(true);
    this.trainerApi.getCourses().subscribe({
      next: (entries) => {
        const entry = entries.find((e) => e.course.id === this.courseId);
        const rec = entry?.scenarios.find((s) => s.id === this.scenarioId);
        if (!rec) {
          this.loading.set(false);
          this.notifications.error('Scenario not found', 'Returning to trainer dashboard.');
          return;
        }
        const p = rec.payload ?? {};
        this.basePayload = { ...p };
        this.title = rec.title;
        this.plainDescription = String(p['plainDescription'] ?? rec.plainDescription ?? '');
        this.shortDescription = String(p['shortDescription'] ?? rec.shortDescription ?? '');
        this.difficulty = rec.difficulty;
        this.estimatedMinutes = Number(p['estimatedMinutes'] ?? rec.estimatedMinutes ?? 20);
        this.status = rec.status;
        this.severity = rec.severity;
        this.affectedApplication = String(p['affectedApplication'] ?? rec.affectedApplication ?? '');
        this.description = String(p['description'] ?? '');
        this.businessImpact = String(p['businessImpact'] ?? '');
        this.initialObservationsText = Array.isArray(p['initialObservations'])
          ? (p['initialObservations'] as string[]).join('\n')
          : '';

        this.sourceFiles = (Array.isArray(p['sourceFiles']) ? p['sourceFiles'] : []).map(
          (f: Record<string, unknown>, i: number) => ({
            id: String(f['id'] ?? `file-${i + 1}`),
            name: String(f['name'] ?? `File${i + 1}.java`),
            language: String(f['language'] ?? 'java') as CodeLanguage,
            path: String(f['path'] ?? `/src/File${i + 1}.java`),
            description: String(f['description'] ?? ''),
            content: String(f['content'] ?? ''),
            highlightedLines: Array.isArray(f['highlightedLines'])
              ? (f['highlightedLines'] as number[])
              : [],
          }),
        );

        this.logs = (Array.isArray(p['logs']) ? p['logs'] : []).map(
          (l: Record<string, unknown>, i: number) => ({
            id: String(l['id'] ?? `log-${i + 1}`),
            timestamp: String(l['timestamp'] ?? '10:00:00'),
            level: String(l['level'] ?? 'INFO') as LogLevel,
            source: String(l['source'] ?? ''),
            message: String(l['message'] ?? ''),
            stackTrace: String(l['stackTrace'] ?? ''),
          }),
        );

        this.evidence = (Array.isArray(p['evidence']) ? p['evidence'] : []).map(
          (ev: Record<string, unknown>, i: number) => ({
            id: String(ev['id'] ?? `ev-${i + 1}`),
            title: String(ev['title'] ?? ''),
            category: String(ev['category'] ?? 'APPLICATION_LOGS') as EvidenceCategory,
            summary: String(ev['summary'] ?? ''),
            details: String(ev['details'] ?? ''),
            initiallyHidden: Boolean(ev['initiallyHidden']),
            unlockActionLabel: String(ev['unlockActionLabel'] ?? ''),
          }),
        );

        this.hints = (Array.isArray(p['hints']) ? p['hints'] : []).map(
          (h: Record<string, unknown>, i: number) => ({
            id: String(h['id'] ?? `hint-${i + 1}`),
            level: Number(h['level'] ?? i + 1),
            title: String(h['title'] ?? ''),
            content: String(h['content'] ?? ''),
            scorePenalty: Number(h['scorePenalty'] ?? 0),
          }),
        );

        this.rootCauseExplanation = String(p['rootCauseExplanation'] ?? '');
        this.expectedResolution = String(p['expectedResolution'] ?? '');
        this.preventiveText = Array.isArray(p['preventiveRecommendations'])
          ? (p['preventiveRecommendations'] as string[]).join('\n')
          : '';

        const sw = (p['scoringWeights'] as Record<string, unknown> | undefined) ?? {};
        this.weights = {
          rootCauseWeight: Number(sw['rootCauseWeight'] ?? 25),
          hypothesisWeight: Number(sw['hypothesisWeight'] ?? 20),
          evidenceWeight: Number(sw['evidenceWeight'] ?? 20),
          edgeCaseWeight: Number(sw['edgeCaseWeight'] ?? 10),
          methodologyWeight: Number(sw['methodologyWeight'] ?? 10),
          resolutionWeight: Number(sw['resolutionWeight'] ?? 10),
          summaryWeight: Number(sw['summaryWeight'] ?? 5),
        };

        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Load failed', err?.message ?? 'Unable to load scenario.');
      },
    });
  }
}
