import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { API_CONFIG } from '../../core/config/api.config';
import {
  CertaintyLevel,
  ExplanationDetailLevel,
  ExplanationResult,
  FactStatus,
  InferenceExecutionResult,
  Investigation,
  InvestigationFact,
  KnowledgeBaseDefinition,
  RuleEvaluationResult,
  SuggestedFactField,
} from '../../core/models/api.models';
import { ExplanationService } from '../../core/services/explanation.service';
import { FactService } from '../../core/services/fact.service';
import { InferenceService, StoredExecutionRef } from '../../core/services/inference.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  buildFriendlyConclusionText,
  extractSuggestedFactFields,
  formatDateTime,
  formatFactValue,
  getOperatorCode,
  humanizeEnum,
} from '../../core/utils/format.util';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { DerivationNodeComponent } from '../../shared/components/derivation-node.component';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { LoadingStateComponent } from '../../shared/components/loading-state.component';
import { BadgeTone, StatusBadgeComponent } from '../../shared/components/status-badge.component';

type WorkspaceStep = 'information' | 'diagnose' | 'results' | 'explanation';

@Component({
  selector: 'app-investigation-workspace',
  imports: [
    FormsModule,
    RouterLink,
    StatusBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
    DerivationNodeComponent,
  ],
  templateUrl: './investigation-workspace.component.html',
  styleUrl: './investigation-workspace.component.scss',
})
export class InvestigationWorkspaceComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly investigationService = inject(InvestigationService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly factService = inject(FactService);
  private readonly inferenceService = inject(InferenceService);
  private readonly explanationService = inject(ExplanationService);
  private readonly notifications = inject(NotificationService);

  protected readonly investigationId = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly activeStep = signal<WorkspaceStep>('information');

  protected readonly investigation = signal<Investigation | null>(null);
  protected readonly knowledgeBase = signal<KnowledgeBaseDefinition | null>(null);
  protected readonly facts = signal<InvestigationFact[]>([]);

  // Step 2: Fact entry
  protected readonly suggestedFields = computed<SuggestedFactField[]>(() =>
    extractSuggestedFactFields(this.knowledgeBase()),
  );
  protected readonly draftValues = signal<Record<string, string>>({});
  protected readonly draftVerified = signal<Record<string, boolean>>({});
  protected readonly addingFact = signal(false);
  protected readonly busyFactId = signal<string | null>(null);

  protected readonly customFactName = signal('');
  protected readonly customFactType = signal<'boolean' | 'string' | 'number' | 'null'>('string');
  protected readonly customFactValue = signal('');
  protected readonly customFactVerified = signal(false);
  protected readonly customFactSource = signal('user-observation');

  // Lifecycle confirm dialog
  protected readonly lifecycleAction = signal<'complete' | 'cancel' | null>(null);
  protected readonly lifecycleBusy = signal(false);

  // Step 3: Diagnosis execution
  protected readonly runningInference = signal(false);
  protected readonly inferenceError = signal<string | null>(null);
  protected readonly maxIterations = signal<number>(API_CONFIG.defaultInferenceLimits.maxIterations);
  protected readonly maxDerivedFacts = signal<number>(API_CONFIG.defaultInferenceLimits.maxDerivedFacts);
  protected readonly showAdvancedLimits = signal(false);
  protected readonly recentExecutions = signal<StoredExecutionRef[]>([]);
  protected readonly executionResult = signal<InferenceExecutionResult | null>(null);
  protected readonly showTechnicalDetails = signal(false);

  // Step 5: Explanation
  protected readonly explanationDetailLevel = signal<ExplanationDetailLevel>('DETAILED');
  protected readonly explanationConclusionFilter = signal('');
  protected readonly loadingExplanation = signal(false);
  protected readonly explanationError = signal<string | null>(null);
  protected readonly explanation = signal<ExplanationResult | null>(null);

  // Derived collections
  protected readonly isOpen = computed(() => this.investigation()?.status === 'OPEN');
  protected readonly isKbUnverified = computed(
    () => this.knowledgeBase() !== null && !this.knowledgeBase()?.provenance?.verified,
  );

  protected readonly userFacts = computed(() =>
    this.facts().filter((f) => f.provenance?.sourceType !== 'INFERENCE'),
  );
  protected readonly observedFacts = computed(() =>
    this.userFacts().filter((f) => f.status === 'OBSERVED'),
  );
  protected readonly confirmedFacts = computed(() =>
    this.userFacts().filter((f) => f.status === 'CONFIRMED'),
  );
  protected readonly rejectedFacts = computed(() =>
    this.userFacts().filter((f) => f.status === 'REJECTED'),
  );
  protected readonly derivedStoredFacts = computed(() =>
    this.facts().filter((f) => f.provenance?.sourceType === 'INFERENCE'),
  );

  protected readonly firedRules = computed<RuleEvaluationResult[]>(() =>
    (this.executionResult()?.ruleEvaluations ?? []).filter((r) => r.matched),
  );
  protected readonly notFiredRules = computed<RuleEvaluationResult[]>(() =>
    (this.executionResult()?.ruleEvaluations ?? []).filter((r) => !r.matched),
  );
  protected readonly missingConfigConditions = computed(() => {
    const missing = new Map<string, { field: string; ruleName: string; message: string }>();
    for (const ruleEval of this.executionResult()?.ruleEvaluations ?? []) {
      for (const cond of ruleEval.conditionResults ?? []) {
        if (cond.status === 'MISSING_FACT' && !missing.has(cond.field)) {
          missing.set(cond.field, {
            field: cond.field,
            ruleName: ruleEval.ruleName || ruleEval.ruleId,
            message: cond.message || 'This information was not provided for the investigation.',
          });
        }
      }
    }
    return Array.from(missing.values());
  });

  protected readonly availableConclusionCodes = computed(() => {
    const codes = new Set<string>();
    for (const conc of this.explanation()?.conclusionExplanations ?? []) {
      codes.add(conc.conclusionCode);
    }
    return Array.from(codes);
  });

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFactValue = formatFactValue;
  protected readonly getOperatorCode = getOperatorCode;
  protected readonly humanizeEnum = humanizeEnum;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id') ?? '';
      this.investigationId.set(id);
      if (id) {
        this.loadWorkspace(id);
      }
    });
  }

  protected loadWorkspace(id: string): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      investigation: this.investigationService.getById(id),
      facts: this.factService.list(id),
    }).subscribe({
      next: ({ investigation, facts }) => {
        this.investigation.set(investigation);
        this.facts.set(facts);
        this.recentExecutions.set(this.inferenceService.getRecentExecutionRefs(id));

        this.kbService
          .getVersion(investigation.knowledgeBaseId, investigation.knowledgeBaseVersion)
          .subscribe({
            next: (versionRecord) => {
              this.knowledgeBase.set(versionRecord.knowledgeBase);
              this.loading.set(false);
            },
            error: (err: Error) => {
              this.notifications.warning(
                'Knowledge base definition unavailable',
                err.message || 'Loaded investigation, but could not fetch bound KB metadata.',
              );
              this.loading.set(false);
            },
          });

        // If an execution was retained in this browser session, pre-load the latest one.
        const refs = this.inferenceService.getRecentExecutionRefs(id);
        if (refs.length > 0 && !this.executionResult()) {
          this.loadExecution(refs[0].executionId, false);
        }
      },
      error: (err: Error) => {
        this.error.set(err.message || 'Failed to load investigation.');
        this.loading.set(false);
      },
    });
  }

  protected setStep(step: WorkspaceStep): void {
    this.activeStep.set(step);
    if (step === 'explanation' && this.executionResult() && !this.explanation()) {
      this.fetchExplanation();
    }
  }

  protected refreshFacts(): void {
    const id = this.investigationId();
    if (!id) return;
    this.factService.list(id).subscribe({
      next: (facts) => this.facts.set(facts),
      error: (err: Error) => this.notifications.error('Could not refresh facts', err.message),
    });
  }

  protected getDraftValue(fieldName: string): string {
    return this.draftValues()[fieldName] ?? '';
  }

  protected setDraftValue(fieldName: string, value: string): void {
    this.draftValues.update((map) => ({ ...map, [fieldName]: value }));
  }

  protected getDraftVerified(fieldName: string): boolean {
    return this.draftVerified()[fieldName] ?? false;
  }

  protected setDraftVerified(fieldName: string, checked: boolean): void {
    this.draftVerified.update((map) => ({ ...map, [fieldName]: checked }));
  }

  protected existingFactForField(fieldName: string): InvestigationFact | undefined {
    return this.userFacts().find((f) => f.name === fieldName && f.status !== 'REJECTED');
  }

  protected addSuggestedFact(field: SuggestedFactField): void {
    if (!this.isOpen() || this.addingFact()) {
      return;
    }
    const raw = this.getDraftValue(field.name).trim();
    if (raw === '') {
      this.notifications.warning('Value required', `Please choose or enter a value for ${field.label}.`);
      return;
    }

    let parsedValue: unknown = raw;
    if (field.inferredType === 'boolean' || raw === 'true' || raw === 'false') {
      parsedValue = raw === 'true';
    } else if (field.inferredType === 'number' && !Number.isNaN(Number(raw))) {
      parsedValue = Number(raw);
    }

    const verified = this.getDraftVerified(field.name);
    this.saveFact(field.name, parsedValue, verified, 'investigation-workspace');
  }

  protected addCustomFact(): void {
    if (!this.isOpen() || this.addingFact()) {
      return;
    }
    const name = this.customFactName().trim();
    if (!name) {
      this.notifications.warning('Fact name required', 'Enter a fact identifier (e.g. label.exists).');
      return;
    }

    let value: unknown;
    const type = this.customFactType();
    if (type === 'boolean') {
      value = this.customFactValue().trim().toLowerCase() === 'true';
    } else if (type === 'number') {
      const n = Number(this.customFactValue());
      if (Number.isNaN(n)) {
        this.notifications.warning('Invalid number', 'Please enter a valid numeric value.');
        return;
      }
      value = n;
    } else if (type === 'null') {
      value = null;
    } else {
      value = this.customFactValue();
    }

    this.saveFact(name, value, this.customFactVerified(), this.customFactSource().trim() || 'user-observation', () => {
      this.customFactName.set('');
      this.customFactValue.set('');
      this.customFactVerified.set(false);
    });
  }

  private saveFact(
    name: string,
    value: unknown,
    verified: boolean,
    source: string,
    onDone?: () => void,
  ): void {
    this.addingFact.set(true);
    this.factService
      .add(this.investigationId(), {
        name,
        value,
        verified,
        provenance: {
          source,
          sourceType: 'OBSERVATION',
          verified,
        },
      })
      .subscribe({
        next: (created) => {
          this.facts.update((list) => [...list, created]);
          this.addingFact.set(false);
          this.notifications.success('Fact added', `Recorded ${created.name} = ${formatFactValue(created.value)}.`);
          onDone?.();
        },
        error: (err: Error) => {
          this.addingFact.set(false);
          this.notifications.error('Could not add fact', err.message);
        },
      });
  }

  protected changeFactStatus(fact: InvestigationFact, status: FactStatus): void {
    if (!this.isOpen() || this.busyFactId()) {
      return;
    }
    this.busyFactId.set(fact.id);
    this.factService.changeStatus(this.investigationId(), fact.id, status).subscribe({
      next: (updated) => {
        this.facts.update((list) => list.map((f) => (f.id === updated.id ? updated : f)));
        this.busyFactId.set(null);
        this.notifications.success('Status updated', `${updated.name} marked as ${updated.status}.`);
      },
      error: (err: Error) => {
        this.busyFactId.set(null);
        this.notifications.error('Status change failed', err.message);
      },
    });
  }

  protected deleteFact(fact: InvestigationFact): void {
    if (!this.isOpen() || this.busyFactId()) {
      return;
    }
    this.busyFactId.set(fact.id);
    this.factService.delete(this.investigationId(), fact.id).subscribe({
      next: () => {
        this.facts.update((list) => list.filter((f) => f.id !== fact.id));
        this.busyFactId.set(null);
        this.notifications.info('Fact removed', `Removed ${fact.name}.`);
      },
      error: (err: Error) => {
        this.busyFactId.set(null);
        this.notifications.error('Delete failed', err.message);
      },
    });
  }

  protected runDiagnosis(): void {
    if (this.runningInference() || !this.isOpen()) {
      return;
    }
    const inv = this.investigation();
    if (!inv) return;

    this.runningInference.set(true);
    this.inferenceError.set(null);

    this.inferenceService
      .execute(inv.id, {
        expectedKnowledgeBaseId: inv.knowledgeBaseId,
        expectedKnowledgeBaseVersion: inv.knowledgeBaseVersion,
        maxIterations: this.maxIterations(),
        maxDerivedFacts: this.maxDerivedFacts(),
      })
      .subscribe({
        next: (result) => {
          this.executionResult.set(result);
          this.recentExecutions.set(this.inferenceService.getRecentExecutionRefs(inv.id));
          this.explanation.set(null);
          this.runningInference.set(false);
          this.refreshFacts();
          this.activeStep.set('results');
          // Pre-fetch detailed explanation so conclusions show certainty levels and plain-language evidence.
          this.fetchExplanation(result.executionId);
          this.notifications.success(
            'Diagnosis complete',
            `Evaluated ${result.rulesEvaluated} rules; ${result.rulesMatched} matched and ${result.factsDerived} derived.`,
          );
        },
        error: (err: Error) => {
          this.inferenceError.set(err.message || 'Inference execution failed.');
          this.runningInference.set(false);
        },
      });
  }

  protected loadExecution(executionId: string, navigateToResults = true): void {
    if (!executionId) return;
    this.inferenceError.set(null);
    this.inferenceService.getExecution(this.investigationId(), executionId).subscribe({
      next: (result) => {
        this.executionResult.set(result);
        this.explanation.set(null);
        this.fetchExplanation(result.executionId);
        if (navigateToResults) {
          this.activeStep.set('results');
        }
      },
      error: (err: Error) => {
        this.inferenceError.set(
          err.message ||
            'Execution record is no longer available in backend memory. Run diagnosis again to generate a new execution.',
        );
      },
    });
  }

  protected fetchExplanation(explicitExecutionId?: string): void {
    const execId = explicitExecutionId ?? this.executionResult()?.executionId;
    if (!execId) return;
    this.loadingExplanation.set(true);
    this.explanationError.set(null);

    this.explanationService
      .get(this.investigationId(), execId, {
        detailLevel: this.explanationDetailLevel(),
        targetConclusionCode: this.explanationConclusionFilter() || undefined,
      })
      .subscribe({
        next: (result) => {
          this.explanation.set(result);
          this.loadingExplanation.set(false);
        },
        error: (err: Error) => {
          this.explanationError.set(err.message || 'Failed to generate explanation.');
          this.loadingExplanation.set(false);
        },
      });
  }

  protected friendlyConclusion(
    message: string | null | undefined,
    code: string,
    evidence: { factName: string; value?: unknown }[] = [],
  ): string {
    return buildFriendlyConclusionText(message, code, evidence);
  }

  protected friendlyRuleMessage(ruleEval: RuleEvaluationResult): string {
    const kbRule = this.knowledgeBase()?.rules.find((r) => r.id === ruleEval.ruleId);
    if (kbRule?.conclusion?.message) {
      return buildFriendlyConclusionText(
        kbRule.conclusion.message,
        kbRule.conclusion.code,
        this.userFacts().map((f) => ({ factName: f.name, value: f.value })),
      );
    }
    return ruleEval.ruleName || ruleEval.ruleId;
  }

  protected ruleRecommendation(ruleId: string): string | null {
    return this.knowledgeBase()?.rules.find((r) => r.id === ruleId)?.recommendation ?? null;
  }

  protected confirmLifecycleAction(): void {
    const action = this.lifecycleAction();
    const inv = this.investigation();
    if (!action || !inv || this.lifecycleBusy()) return;

    this.lifecycleBusy.set(true);
    const call$ =
      action === 'complete'
        ? this.investigationService.complete(inv.id)
        : this.investigationService.cancel(inv.id);

    call$.subscribe({
      next: (updated) => {
        this.investigation.set(updated);
        this.lifecycleBusy.set(false);
        this.lifecycleAction.set(null);
        this.notifications.success(
          action === 'complete' ? 'Investigation completed' : 'Investigation cancelled',
          'Recorded facts remain preserved in read-only mode.',
        );
      },
      error: (err: Error) => {
        this.lifecycleBusy.set(false);
        this.lifecycleAction.set(null);
        this.notifications.error('Action failed', err.message);
      },
    });
  }

  protected certaintyTone(level: CertaintyLevel): BadgeTone {
    switch (level) {
      case 'SUPPORTED':
        return 'success';
      case 'PARTIALLY_SUPPORTED':
        return 'warning';
      case 'CONFLICTING_EVIDENCE':
        return 'danger';
      case 'INSUFFICIENT_EVIDENCE':
        return 'neutral';
    }
  }

  protected severityTone(severity: string | null | undefined): BadgeTone {
    switch (severity) {
      case 'CRITICAL':
      case 'ERROR':
        return 'danger';
      case 'WARNING':
        return 'warning';
      case 'INFO':
        return 'info';
      default:
        return 'neutral';
    }
  }

  protected investigationStatusTone(status: string): BadgeTone {
    switch (status) {
      case 'OPEN':
        return 'primary';
      case 'COMPLETED':
        return 'success';
      default:
        return 'neutral';
    }
  }
}
