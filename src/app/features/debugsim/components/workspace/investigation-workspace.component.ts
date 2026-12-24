import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { exhaustMap, finalize } from 'rxjs/operators';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  MentorActionType,
  SourceFile,
  WorkspacePayload,
  WorkspaceTab,
  formatDuration,
  formatTrackLabel,
} from '../../models/debugsim.models';
import { DebugSimApiService } from '../../services/debugsim-api.service';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { AiMentorDrawerComponent } from './ai-mentor-drawer.component';
import { CodeExplorerComponent } from './code-explorer.component';
import { EvidenceExplorerComponent } from './evidence-explorer.component';
import { InvestigationJournalComponent } from './investigation-journal.component';
import { LogExplorerComponent } from './log-explorer.component';

interface GuidedStepDef {
  label: string;
  tab: WorkspaceTab;
}

@Component({
  selector: 'app-ds-investigation-workspace',
  imports: [
    CodeExplorerComponent,
    LogExplorerComponent,
    EvidenceExplorerComponent,
    InvestigationJournalComponent,
    AiMentorDrawerComponent,
  ],
  template: `
    @if (loading()) {
      <div class="ds-loading-row">
        <span class="ds-spinner"></span>
        <span>Loading investigation workspace...</span>
      </div>
    } @else if (workspace(); as ws) {
      <div class="ds-ws">
        <header class="ds-ws-head ds-card" data-tour="incident-overview">
          <div class="ds-ws-title-group">
            <span
              class="ds-badge"
              [class.ds-badge-error]="ws.scenario.severity === 'SEV-1'"
              [class.ds-badge-warning]="ws.scenario.severity !== 'SEV-1'"
            >
              {{ ws.scenario.severity }}
            </span>
            <span class="ds-badge ds-badge-info">{{ trackLabel(ws.scenario.technology) }}</span>
            <h1>{{ ws.scenario.title }}</h1>
          </div>

          <div class="ds-ws-controls">
            <div class="ds-mode-toggle" role="group" aria-label="Workspace mode">
              <button
                type="button"
                class="ds-mode-btn"
                [class.active]="state.guidedMode()"
                (click)="setGuidedMode(true)"
              >
                Guided Mode
              </button>
              <button
                type="button"
                class="ds-mode-btn"
                [class.active]="!state.guidedMode()"
                (click)="setGuidedMode(false)"
              >
                Expert Mode
              </button>
            </div>

            <div class="ds-ws-metrics" data-tour="investigation-progress">
              <span class="ds-badge ds-mono" title="Elapsed time">{{ elapsedFormatted() }}</span>
              <span class="ds-badge ds-badge-info">
                Clues: {{ visibleEvidenceCount() }}/{{ ws.evidence.length }}
              </span>
              <span class="ds-badge ds-badge-brand">
                Ideas: {{ ideasCount() }}
              </span>
            </div>

            <button
              type="button"
              class="ds-btn ds-btn-secondary ds-btn-sm"
              data-tour="ai-mentor"
              (click)="mentorOpen.update((v) => !v)"
            >
              ASK MENTOR
            </button>

            <button
              type="button"
              class="ds-btn ds-btn-primary ds-btn-sm"
              data-tour="submit-resolution"
              (click)="goToSubmit()"
            >
              Submit your solution
            </button>
          </div>
        </header>

        @if (state.guidedMode()) {
          <nav class="ds-guided-strip" aria-label="Guided investigation steps">
            @for (step of guidedSteps; track step.label; let idx = $index) {
              <button
                type="button"
                class="ds-guided-step"
                [class.done]="idx < guidedStepIndex()"
                [class.current]="idx === guidedStepIndex()"
                (click)="switchTab(step.tab)"
              >
                {{ step.label }}
              </button>
            }
          </nav>
        }

        <div class="ds-ws-tabs" role="tablist" aria-label="Workspace sections">
          <button
            type="button"
            role="tab"
            class="ds-ws-tab"
            data-tour="code-tab"
            [attr.aria-selected]="activeTab() === 'CODE'"
            [class.active]="activeTab() === 'CODE'"
            (click)="switchTab('CODE')"
          >
            <strong>Code ({{ ws.sourceFiles.length }})</strong>
            <span>Find what is wrong.</span>
          </button>

          <button
            type="button"
            role="tab"
            class="ds-ws-tab"
            data-tour="logs-tab"
            [attr.aria-selected]="activeTab() === 'LOGS'"
            [class.active]="activeTab() === 'LOGS'"
            (click)="switchTab('LOGS')"
          >
            <strong>Logs ({{ ws.logs.length }})</strong>
            <span>See what happened.</span>
          </button>

          <button
            type="button"
            role="tab"
            class="ds-ws-tab"
            data-tour="evidence-tab"
            [attr.aria-selected]="activeTab() === 'EVIDENCE'"
            [class.active]="activeTab() === 'EVIDENCE'"
            (click)="switchTab('EVIDENCE')"
          >
            <strong>Evidence ({{ visibleEvidenceCount() }}/{{ ws.evidence.length }})</strong>
            <span>Collect clues.</span>
          </button>

          <button
            type="button"
            role="tab"
            class="ds-ws-tab"
            data-tour="findings-tab"
            [attr.aria-selected]="activeTab() === 'FINDINGS'"
            [class.active]="activeTab() === 'FINDINGS'"
            (click)="switchTab('FINDINGS')"
          >
            <strong>My Findings ({{ ideasCount() }})</strong>
            <span>Record what you think.</span>
          </button>
        </div>

        <div class="ds-ws-panel">
          @switch (activeTab()) {
            @case ('CODE') {
              <app-ds-code-explorer
                [files]="ws.sourceFiles"
                [openedFileIds]="ws.session.openedFileIds"
                [activeFileId]="ws.session.activeFileId"
                [simulationRules]="ws.simulationRules"
                [simulationResults]="ws.session.simulationResults"
                [simRunning]="simRunning()"
                (fileSelected)="onOpenFile($event)"
                (explainFile)="onExplainFile($event)"
                (runSimulation)="onRunSimulation($event)"
              ></app-ds-code-explorer>
            }
            @case ('LOGS') {
              <app-ds-log-explorer
                [logs]="ws.logs"
                (filterChanged)="onFilterLogs($event)"
                (askExplainError)="onAskMentor({ actionType: 'EXPLAIN_ERROR', question: 'Explain this error' })"
                (askExplainStackTrace)="onAskMentor({ actionType: 'EXPLAIN_STACK_TRACE', question: 'Explain the stack trace' })"
              ></app-ds-log-explorer>
            }
            @case ('EVIDENCE') {
              <app-ds-evidence-explorer
                [evidence]="ws.evidence"
                [timeline]="ws.timeline"
                [inspectedEvidenceIds]="ws.session.inspectedEvidenceIds"
                [inspectedTimelineIds]="ws.session.inspectedTimelineIds"
                [unlockingId]="unlockingEvidenceId()"
                (inspectEvidence)="onInspectEvidence($event)"
                (unlockEvidence)="onUnlockEvidence($event)"
                (timelineInspected)="onInspectTimeline($event)"
              ></app-ds-evidence-explorer>
            }
            @case ('FINDINGS') {
              <app-ds-investigation-journal
                [hypothesisConfig]="ws.hypothesisConfig"
                [observations]="ws.observations"
                [structured]="ws.session.structuredHypotheses"
                [actionLog]="ws.session.actionLog ?? []"
                [openedFileCount]="ws.session.openedFileIds.length"
                [totalFileCount]="ws.sourceFiles.length"
                [unlockedCount]="ws.session.unlockedEvidenceIds.length"
                [evaluating]="evaluatingHypotheses()"
                (evaluateHypotheses)="onEvaluateHypotheses($event)"
                (observationToggled)="onToggleObservation($event)"
              ></app-ds-investigation-journal>
            }
          }
        </div>
      </div>

      <app-ds-ai-mentor-drawer
        [open]="mentorOpen()"
        [messages]="ws.mentorMessages"
        [revealedHintLevel]="ws.session.revealedHintLevel"
        [totalHintCount]="ws.totalHintCount"
        [activeTopicLabel]="ws.activeTopicLabel || ws.session.activeTopicLabel"
        [busy]="mentorBusy()"
        (close)="mentorOpen.set(false)"
        (ask)="onAskMentor($event)"
        (resetTopic)="onResetTopic()"
      ></app-ds-ai-mentor-drawer>
    } @else {
      <div class="ds-alert ds-alert-error">Unable to load investigation workspace.</div>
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

    .ds-ws {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ds-ws-head {
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      border-left: 4px solid #0d549b;
    }

    .ds-ws-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-ws-title-group h1 {
      font-size: 17px;
      font-weight: 800;
      margin: 0;
      color: #111827;
    }

    .ds-ws-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ds-mode-toggle {
      display: inline-flex;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      overflow: hidden;
    }

    .ds-mode-btn {
      border: none;
      background: #ffffff;
      color: #374151;
      font-size: 11.5px;
      font-weight: 700;
      padding: 5px 9px;
      cursor: pointer;
    }

    .ds-mode-btn.active {
      background: #0d549b;
      color: #ffffff;
    }

    .ds-ws-metrics {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ds-guided-strip {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      padding-bottom: 2px;
    }

    .ds-guided-step {
      padding: 6px 10px;
      border-radius: 6px;
      border: 1px solid #e5e7eb;
      background: #ffffff;
      color: #4b5563;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
    }

    .ds-guided-step.done {
      background: #dcfce7;
      border-color: #86efac;
      color: #166534;
    }

    .ds-guided-step.current {
      background: #eef5fc;
      border-color: #0d549b;
      color: #0d549b;
    }

    .ds-ws-tabs {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    @media (max-width: 780px) {
      .ds-ws-tabs {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .ds-ws-tab {
      text-align: left;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid #e5e7eb;
      border-bottom: 3px solid transparent;
      background: #ffffff;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      color: #374151;
    }

    .ds-ws-tab strong {
      font-size: 13.5px;
      color: #111827;
    }

    .ds-ws-tab span {
      font-size: 12px;
      color: #6b7280;
    }

    .ds-ws-tab.active {
      border-color: #bfd6ee;
      border-bottom-color: #0d549b;
      background: #f8fbff;
    }

    .ds-ws-tab.active strong {
      color: #0d549b;
    }
  `,
})
export class InvestigationWorkspaceComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(DebugSimApiService);
  protected readonly state = inject(DebugSimStateService);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = signal(true);
  protected readonly workspace = signal<WorkspacePayload | null>(null);
  protected readonly activeTab = signal<WorkspaceTab>('CODE');
  protected readonly elapsedSeconds = signal(0);
  protected readonly mentorOpen = signal(false);
  protected readonly mentorBusy = signal(false);
  protected readonly unlockingEvidenceId = signal<string | null>(null);
  protected readonly evaluatingHypotheses = signal(false);
  protected readonly simRunning = signal(false);

  protected readonly guidedSteps: readonly GuidedStepDef[] = [
    { label: 'STEP 1 — UNDERSTAND THE PROBLEM', tab: 'CODE' },
    { label: 'STEP 2 — INSPECT THE CODE', tab: 'CODE' },
    { label: 'STEP 3 — CHECK THE LOGS', tab: 'LOGS' },
    { label: 'STEP 4 — FORM A HYPOTHESIS', tab: 'FINDINGS' },
    { label: 'STEP 5 — COLLECT EVIDENCE', tab: 'EVIDENCE' },
    { label: 'STEP 6 — SUBMIT YOUR FINDINGS', tab: 'FINDINGS' },
  ];

  private scenarioId = '';
  private isPreview = false;
  private tickTimer: number | null = null;
  private heartbeatCounter = 0;

  private readonly subs = new Subscription();
  private readonly unlock$ = new Subject<string>();
  private readonly evalHyp$ = new Subject<{
    selectedOptionIds: string[];
    priorityOptionId: string;
    selectedObservationIds: string[];
  }>();
  private readonly sim$ = new Subject<{ ruleId: string; value: string }>();
  private readonly mentor$ = new Subject<{ actionType: MentorActionType; question: string }>();

  protected readonly elapsedFormatted = computed(() => formatDuration(this.elapsedSeconds()));

  protected readonly visibleEvidenceCount = computed(
    () => (this.workspace()?.evidence ?? []).filter((e) => !e.locked).length,
  );

  protected readonly ideasCount = computed(() => {
    const sh = this.workspace()?.session.structuredHypotheses;
    return sh?.selectedOptionIds?.length ?? 0;
  });

  protected readonly guidedStepIndex = computed(() => {
    const ws = this.workspace();
    if (!ws) return 0;
    const hasHyp = (ws.session.structuredHypotheses?.selectedOptionIds?.length ?? 0) > 0;
    const hasUnlocked = ws.session.unlockedEvidenceIds.length > 0;
    const filteredLogs = (ws.session.actionLog ?? []).some((a) => a.actionType === 'FILTER_LOGS');
    if (hasHyp && hasUnlocked) return 5;
    if (hasHyp) return 4;
    if (filteredLogs) return 3;
    if (ws.session.openedFileIds.length >= 2) return 2;
    if (ws.session.openedFileIds.length >= 1) return 1;
    return 0;
  });

  ngOnInit(): void {
    this.setupExhaustPipelines();

    this.subs.add(
      this.route.queryParamMap.subscribe((qp) => {
        const tab = qp.get('tab');
        if (tab === 'CODE' || tab === 'LOGS' || tab === 'EVIDENCE' || tab === 'FINDINGS') {
          this.activeTab.set(tab);
          this.state.setActiveWorkspaceTab(tab);
        }
        this.isPreview = qp.get('preview') === 'true';
      }),
    );

    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.scenarioId = params.get('id') ?? '';
        this.isPreview = this.route.snapshot.queryParamMap.get('preview') === 'true';
        this.loadWorkspace();
      }),
    );
  }

  ngOnDestroy(): void {
    this.stopTimer();
    this.subs.unsubscribe();
  }

  protected switchTab(tab: WorkspaceTab): void {
    this.activeTab.set(tab);
    this.state.setActiveWorkspaceTab(tab);
    void this.router.navigate([], {
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected setGuidedMode(guided: boolean): void {
    this.state.updatePreferences({ guidedMode: guided });
  }

  protected onOpenFile(fileId: string): void {
    this.api.openFile(this.scenarioId, fileId, this.isPreview).subscribe({
      next: (session) => this.patchSession(session),
      error: () => undefined,
    });
  }

  protected onExplainFile(file: SourceFile): void {
    this.mentorOpen.set(true);
    this.mentor$.next({
      actionType: 'FREEFORM',
      question: `Explain what ${file.name} does in this scenario`,
    });
  }

  protected onFilterLogs(detail: string): void {
    this.api.filterLogs(this.scenarioId, detail, this.isPreview).subscribe({
      next: (session) => this.patchSession(session),
      error: () => undefined,
    });
  }

  protected onInspectEvidence(evidenceId: string): void {
    this.api.inspectEvidence(this.scenarioId, evidenceId, this.isPreview).subscribe({
      next: (session) => this.patchSession(session),
      error: () => undefined,
    });
  }

  protected onUnlockEvidence(evidenceId: string): void {
    this.unlock$.next(evidenceId);
  }

  protected onInspectTimeline(eventId: string): void {
    this.api.inspectTimeline(this.scenarioId, eventId, this.isPreview).subscribe({
      next: (session) => this.patchSession(session),
      error: () => undefined,
    });
  }

  protected onEvaluateHypotheses(payload: {
    selectedOptionIds: string[];
    priorityOptionId: string;
    selectedObservationIds: string[];
  }): void {
    this.evalHyp$.next(payload);
  }

  protected onToggleObservation(observationId: string): void {
    this.api.toggleObservation(this.scenarioId, observationId, this.isPreview).subscribe({
      next: (session) => this.patchSession(session),
      error: () => undefined,
    });
  }

  protected onRunSimulation(payload: { ruleId: string; value: string }): void {
    this.sim$.next(payload);
  }

  protected onAskMentor(payload: { actionType: MentorActionType; question: string }): void {
    this.mentorOpen.set(true);
    this.mentor$.next(payload);
  }

  protected onResetTopic(): void {
    this.api.resetMentorTopic(this.scenarioId, this.isPreview).subscribe({
      next: () => {
        this.workspace.update((ws) =>
          ws
            ? {
                ...ws,
                activeTopicLabel: null,
                session: { ...ws.session, activeTopicLabel: null },
              }
            : ws,
        );
      },
    });
  }

  protected goToSubmit(): void {
    void this.router.navigate(['/debugsim/scenarios', this.scenarioId, 'submit'], {
      queryParams: this.isPreview ? { preview: 'true' } : undefined,
    });
  }

  protected trackLabel(t: string): string {
    return formatTrackLabel(t);
  }

  private setupExhaustPipelines(): void {
    this.subs.add(
      this.unlock$
        .pipe(
          exhaustMap((evidenceId) => {
            this.unlockingEvidenceId.set(evidenceId);
            return this.api.unlockEvidence(this.scenarioId, evidenceId, this.isPreview).pipe(
              finalize(() => this.unlockingEvidenceId.set(null)),
            );
          }),
        )
        .subscribe({
          next: (res) => {
            this.workspace.update((ws) => {
              if (!ws) return ws;
              const evidence = ws.evidence.map((item) =>
                res.unlockedEvidence && item.id === res.unlockedEvidence.id
                  ? res.unlockedEvidence
                  : item,
              );
              return { ...ws, evidence, session: res.session };
            });
            this.notifications.success(
              'Evidence unlocked',
              'Hypothesis feedback has been refreshed.',
            );
          },
          error: (err) => {
            this.notifications.error('Unlock failed', err?.message ?? 'Unable to unlock evidence.');
          },
        }),
    );

    this.subs.add(
      this.evalHyp$
        .pipe(
          exhaustMap((payload) => {
            this.evaluatingHypotheses.set(true);
            return this.api.evaluateHypotheses(this.scenarioId, payload, this.isPreview).pipe(
              finalize(() => this.evaluatingHypotheses.set(false)),
            );
          }),
        )
        .subscribe({
          next: (res) => {
            this.patchSession(res.session);
            this.notifications.success('Hypotheses evaluated', 'Diagnostic feedback updated.');
          },
          error: (err) => {
            this.notifications.error('Evaluation failed', err?.message ?? 'Please try again.');
          },
        }),
    );

    this.subs.add(
      this.sim$
        .pipe(
          exhaustMap(({ ruleId, value }) => {
            this.simRunning.set(true);
            return this.api.runSimulation(this.scenarioId, ruleId, value, this.isPreview).pipe(
              finalize(() => this.simRunning.set(false)),
            );
          }),
        )
        .subscribe({
          next: (res) => {
            this.patchSession(res.session);
          },
          error: (err) => {
            this.notifications.error('Simulation failed', err?.message ?? 'Please try again.');
          },
        }),
    );

    this.subs.add(
      this.mentor$
        .pipe(
          exhaustMap(({ actionType, question }) => {
            this.mentorBusy.set(true);
            return this.api.askMentor(this.scenarioId, actionType, question, this.isPreview).pipe(
              finalize(() => this.mentorBusy.set(false)),
            );
          }),
        )
        .subscribe({
          next: (res) => {
            this.workspace.update((ws) => {
              if (!ws) return ws;
              return {
                ...ws,
                mentorMessages: [...ws.mentorMessages, res.userMessage, res.mentorReply],
                activeTopicLabel: res.activeTopicLabel ?? null,
                session: {
                  ...ws.session,
                  revealedHintLevel: res.revealedHintLevel,
                  activeTopicLabel: res.activeTopicLabel ?? null,
                },
              };
            });
          },
          error: (err) => {
            this.notifications.error('Mentor unavailable', err?.message ?? 'Please try again.');
          },
        }),
    );
  }

  private loadWorkspace(): void {
    this.loading.set(true);
    this.stopTimer();
    this.api.getWorkspace(this.scenarioId, this.isPreview).subscribe({
      next: (ws) => {
        this.workspace.set(ws);
        this.elapsedSeconds.set(ws.session.elapsedSeconds ?? 0);
        this.loading.set(false);
        this.state.setHeaderContext({
          backTarget: this.isPreview
            ? ['/debugsim/trainer']
            : ['/debugsim/scenarios', ws.scenario.id, 'briefing'],
          breadcrumbIndex: 2,
          tech: ws.scenario.technology,
          scenarioId: ws.scenario.id,
          previewMode: this.isPreview,
        });
        this.startTimer();
      },
      error: (err) => {
        this.loading.set(false);
        this.notifications.error('Workspace error', err?.message ?? 'Unable to load workspace.');
      },
    });
  }

  private patchSession(session: WorkspacePayload['session']): void {
    this.workspace.update((ws) => (ws ? { ...ws, session } : ws));
  }

  private startTimer(): void {
    const ws = this.workspace();
    if (!ws || ws.session.status === 'COMPLETED') return;
    this.heartbeatCounter = 0;
    this.tickTimer = window.setInterval(() => {
      const current = this.workspace();
      if (!current || current.session.status === 'COMPLETED') {
        this.stopTimer();
        return;
      }
      const next = this.elapsedSeconds() + 1;
      this.elapsedSeconds.set(next);
      this.heartbeatCounter++;
      if (!this.isPreview && this.heartbeatCounter >= 5) {
        this.heartbeatCounter = 0;
        this.api.heartbeat(this.scenarioId, next, false).subscribe({ error: () => undefined });
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }
}
