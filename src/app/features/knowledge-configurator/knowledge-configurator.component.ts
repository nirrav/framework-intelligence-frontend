import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FieApiError } from '../../core/interceptors/api-error.interceptor';
import {
  KnowledgeBaseSummary,
  KnowledgeBaseVersionRecord,
  KnowledgeSeverity,
  KnowledgeValidationIssueDetail,
  SEVERITY_LEVELS,
  SOURCE_TYPES,
  STANDARD_OPERATORS,
  STANDARD_RELATIONSHIP_TYPES,
  SourceType,
} from '../../core/models/api.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  extractIssueDetails,
  formatDateTime,
  getOperatorCode,
  getRelationshipTypeValue,
} from '../../core/utils/format.util';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface EditableCondition {
  field: string;
  operator: string;
  expectedValueText: string;
  description: string;
}

interface EditableRule {
  id: string;
  name: string;
  description: string;
  severity: KnowledgeSeverity;
  enabled: boolean;
  conclusionCode: string;
  conclusionMessage: string;
  derivedFactName: string;
  derivedFactValueText: string;
  explanation: string;
  recommendation: string;
  conditions: EditableCondition[];
}

interface EditableComponent {
  id: string;
  name: string;
  type: string;
  category: string;
  description: string;
}

interface EditableRelationship {
  id: string;
  sourceComponentId: string;
  targetComponentId: string;
  relationshipType: string;
  description: string;
}

interface PreviewSummary {
  exact: boolean;
  components: number;
  relationships: number;
  rules: number;
  error: string | null;
}

@Component({
  selector: 'app-knowledge-configurator',
  imports: [FormsModule, RouterLink, StatusBadgeComponent],
  templateUrl: './knowledge-configurator.component.html',
  styleUrl: './knowledge-configurator.component.scss',
})
export class KnowledgeConfiguratorComponent implements OnInit {
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly notifications = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);

  protected readonly submitMode = signal<'register' | 'update'>('register');
  protected readonly editorMode = signal<'raw' | 'structured'>('raw');
  protected readonly targetKbId = signal('');
  protected readonly existingKbs = signal<KnowledgeBaseSummary[]>([]);

  protected readonly format = signal<'YAML' | 'JSON'>('YAML');
  protected readonly sourceName = signal('');
  protected readonly rawContent = signal('');
  protected readonly uploadedFileName = signal<string | null>(null);

  protected readonly sampleModalOpen = signal(false);
  protected readonly sampleContent = signal('');
  protected readonly loadingSample = signal(false);

  protected readonly submitting = signal(false);
  protected readonly submissionError = signal<string | null>(null);
  protected readonly submissionErrorCode = signal<string | null>(null);
  protected readonly validationIssues = signal<KnowledgeValidationIssueDetail[]>([]);
  protected readonly savedResult = signal<KnowledgeBaseVersionRecord | null>(null);

  // Structured editor state
  protected readonly kbId = signal('');
  protected readonly kbName = signal('');
  protected readonly kbDescription = signal('');
  protected readonly kbDomain = signal('');
  protected readonly kbSchemaVersion = signal('1.0.0');
  protected readonly kbVersion = signal('1.0.0');
  protected readonly provSource = signal('');
  protected readonly provSourceType = signal<SourceType>('DOCUMENTATION');
  protected readonly provReference = signal('');
  protected readonly provVerified = signal(false);
  protected readonly provNotes = signal('');
  protected readonly components = signal<EditableComponent[]>([]);
  protected readonly relationships = signal<EditableRelationship[]>([]);
  protected readonly rules = signal<EditableRule[]>([]);
  protected readonly structuredTab = signal<'meta' | 'components' | 'relationships' | 'rules'>('meta');

  protected readonly severityLevels = SEVERITY_LEVELS;
  protected readonly sourceTypes = SOURCE_TYPES;
  protected readonly standardOperators = STANDARD_OPERATORS;
  protected readonly standardRelationshipTypes = STANDARD_RELATIONSHIP_TYPES;

  protected readonly formatDateTime = formatDateTime;

  protected readonly previewSummary = computed<PreviewSummary>(() => {
    if (this.editorMode() === 'structured') {
      return {
        exact: true,
        components: this.components().length,
        relationships: this.relationships().length,
        rules: this.rules().length,
        error: null,
      };
    }

    const text = this.rawContent().trim();
    if (!text) {
      return { exact: true, components: 0, relationships: 0, rules: 0, error: null };
    }

    if (this.format() === 'JSON') {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        return {
          exact: true,
          components: Array.isArray(parsed['components']) ? parsed['components'].length : 0,
          relationships: Array.isArray(parsed['relationships']) ? parsed['relationships'].length : 0,
          rules: Array.isArray(parsed['rules']) ? parsed['rules'].length : 0,
          error: null,
        };
      } catch (ex) {
        return {
          exact: true,
          components: 0,
          relationships: 0,
          rules: 0,
          error: ex instanceof Error ? `JSON syntax error: ${ex.message}` : 'Invalid JSON syntax.',
        };
      }
    }

    // Best-effort preview count estimate for YAML; authoritative parsing happens on backend.
    return {
      exact: false,
      components: this.countYamlSectionItems(text, 'components'),
      relationships: this.countYamlSectionItems(text, 'relationships'),
      rules: this.countYamlSectionItems(text, 'rules'),
      error: null,
    };
  });

  protected readonly detectedKbId = computed<string | null>(() => {
    if (this.editorMode() === 'structured') {
      const id = this.kbId().trim();
      return id || null;
    }
    const text = this.rawContent();
    if (!text.trim()) {
      return null;
    }
    if (this.format() === 'JSON') {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        return typeof parsed['id'] === 'string' && parsed['id'].trim() ? parsed['id'].trim() : null;
      } catch {
        return null;
      }
    }
    const match = text.match(/^id:\s*(.+?)\s*$/m);
    if (!match) {
      return null;
    }
    const cleaned = match[1].trim().replace(/^['"]|['"]$/g, '');
    return cleaned || null;
  });

  protected readonly duplicateKbMatch = computed<KnowledgeBaseSummary | null>(() => {
    if (this.submitMode() !== 'register') {
      return null;
    }
    const id = this.detectedKbId();
    if (!id) {
      return null;
    }
    return this.existingKbs().find((kb) => kb.id === id) ?? null;
  });

  protected readonly structuredJsonPreview = computed(() =>
    JSON.stringify(this.buildStructuredObject(), null, 2),
  );

  ngOnInit(): void {
    this.kbService.listAll().subscribe({
      next: (list) => this.existingKbs.set(list),
      error: () => {
        // Non-blocking; existing KB dropdown stays empty if backend unreachable.
      },
    });

    this.route.queryParamMap.subscribe((params) => {
      const updateId = params.get('update');
      if (updateId) {
        this.submitMode.set('update');
        this.targetKbId.set(updateId);
        this.loadExistingForUpdate(updateId);
      } else if (params.get('sample') === '1') {
        this.loadSampleIntoEditor();
      }
    });
  }

  protected setSubmitMode(mode: 'register' | 'update'): void {
    this.submitMode.set(mode);
    this.clearFeedback();
  }

  protected setEditorMode(mode: 'raw' | 'structured'): void {
    this.editorMode.set(mode);
    this.clearFeedback();
  }

  protected loadExistingForUpdate(kbId: string): void {
    if (!kbId) {
      return;
    }
    this.targetKbId.set(kbId);
    this.kbService.getById(kbId).subscribe({
      next: (def) => {
        this.format.set('JSON');
        this.sourceName.set(`${kbId}-next.json`);
        this.rawContent.set(JSON.stringify(def, null, 2));
        this.populateStructuredFromDefinition(def);
      },
      error: (err: Error) => {
        this.notifications.error('Could not load knowledge base', err.message);
      },
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json')) {
      this.format.set('JSON');
    } else if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
      this.format.set('YAML');
    } else {
      this.notifications.warning(
        'Unsupported file extension',
        'Please select a .yaml, .yml, or .json knowledge base file.',
      );
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.rawContent.set(typeof reader.result === 'string' ? reader.result : '');
      this.sourceName.set(file.name);
      this.uploadedFileName.set(file.name);
      this.editorMode.set('raw');
      this.clearFeedback();
      this.notifications.info('File loaded', `Loaded ${file.name} (${this.format()}).`);
    };
    reader.readAsText(file);
    input.value = '';
  }

  protected loadSampleIntoEditor(): void {
    this.loadingSample.set(true);
    this.kbService.loadSampleYaml().subscribe({
      next: (yaml) => {
        this.format.set('YAML');
        this.sourceName.set('framework-config-kb.yaml');
        this.uploadedFileName.set('framework-config-kb.yaml');
        this.rawContent.set(yaml);
        this.editorMode.set('raw');
        this.clearFeedback();
        this.loadingSample.set(false);
        this.notifications.success(
          'Sample loaded',
          'Loaded bundled framework-config-kb.yaml into the editor.',
        );
      },
      error: (err: Error) => {
        this.loadingSample.set(false);
        const message = err.message || 'Could not load framework-config-kb.yaml.';
        this.submissionError.set(message);
        this.submissionErrorCode.set('SAMPLE_LOAD_FAILED');
        this.notifications.error('Sample unavailable', message);
      },
    });
  }

  protected openSampleModal(): void {
    if (this.sampleContent()) {
      this.sampleModalOpen.set(true);
      return;
    }
    this.loadingSample.set(true);
    this.kbService.loadSampleYaml().subscribe({
      next: (yaml) => {
        this.sampleContent.set(yaml);
        this.sampleModalOpen.set(true);
        this.loadingSample.set(false);
      },
      error: (err: Error) => {
        this.loadingSample.set(false);
        const message = err.message || 'Could not load framework-config-kb.yaml.';
        this.submissionError.set(message);
        this.submissionErrorCode.set('SAMPLE_LOAD_FAILED');
        this.notifications.error('Sample unavailable', message);
      },
    });
  }

  protected downloadSample(): void {
    this.kbService.loadSampleYaml().subscribe({
      next: (yaml) => {
        const blob = new Blob([yaml], { type: 'application/x-yaml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'framework-config-kb.yaml';
        link.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.notifications.error('Download failed', 'Could not download sample YAML file.');
      },
    });
  }

  protected copyStructuredToRaw(): void {
    this.format.set('JSON');
    this.rawContent.set(this.structuredJsonPreview());
    if (!this.sourceName()) {
      this.sourceName.set(`${this.kbId() || 'knowledge-base'}.json`);
    }
    this.editorMode.set('raw');
    this.notifications.info('Exported to JSON editor', 'You can inspect or edit the JSON before submitting.');
  }

  protected loadRawJsonIntoStructured(): void {
    if (this.format() !== 'JSON') {
      this.notifications.warning(
        'JSON required',
        'The structured editor currently imports JSON definitions. YAML files can be edited directly in the raw editor and submitted verbatim to the backend.',
      );
      return;
    }
    try {
      const parsed = JSON.parse(this.rawContent());
      this.populateStructuredFromDefinition(parsed);
      this.editorMode.set('structured');
      this.notifications.success('Imported into structured editor', 'Review the sections before submitting.');
    } catch (ex) {
      this.notifications.error(
        'Cannot parse JSON',
        ex instanceof Error ? ex.message : 'Invalid JSON content.',
      );
    }
  }

  // Structured editor mutations
  protected addComponent(): void {
    const idx = this.components().length + 1;
    this.components.update((list) => [
      ...list,
      { id: `COMPONENT_${idx}`, name: '', type: 'COMPONENT', category: '', description: '' },
    ]);
  }

  protected removeComponent(index: number): void {
    this.components.update((list) => list.filter((_, i) => i !== index));
  }

  protected addRelationship(): void {
    const idx = this.relationships().length + 1;
    const comps = this.components();
    this.relationships.update((list) => [
      ...list,
      {
        id: `REL_${idx}`,
        sourceComponentId: comps[0]?.id ?? '',
        targetComponentId: comps[1]?.id ?? comps[0]?.id ?? '',
        relationshipType: 'REFERENCES',
        description: '',
      },
    ]);
  }

  protected removeRelationship(index: number): void {
    this.relationships.update((list) => list.filter((_, i) => i !== index));
  }

  protected addRule(): void {
    const idx = this.rules().length + 1;
    this.rules.update((list) => [
      ...list,
      {
        id: `RULE_${String(idx).padStart(3, '0')}`,
        name: '',
        description: '',
        severity: 'WARNING',
        enabled: true,
        conclusionCode: `ISSUE_${idx}`,
        conclusionMessage: '',
        derivedFactName: '',
        derivedFactValueText: 'true',
        explanation: '',
        recommendation: '',
        conditions: [{ field: '', operator: 'EQUALS', expectedValueText: 'true', description: '' }],
      },
    ]);
  }

  protected removeRule(index: number): void {
    this.rules.update((list) => list.filter((_, i) => i !== index));
  }

  protected addCondition(rule: EditableRule): void {
    rule.conditions.push({
      field: '',
      operator: 'EQUALS',
      expectedValueText: '',
      description: '',
    });
  }

  protected removeCondition(rule: EditableRule, conditionIndex: number): void {
    rule.conditions.splice(conditionIndex, 1);
  }

  protected isUnaryOperator(operator: string): boolean {
    const normalized = operator.trim().toUpperCase();
    return normalized === 'EXISTS' || normalized === 'NOT_EXISTS';
  }

  protected switchToUpdateExisting(kbId: string): void {
    this.submitMode.set('update');
    this.targetKbId.set(kbId);
    this.clearFeedback();
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }
    this.clearFeedback();

    const duplicate = this.duplicateKbMatch();
    if (duplicate) {
      this.submissionErrorCode.set('DUPLICATE_ID');
      this.submissionError.set(
        `Knowledge base '${duplicate.id}' is already registered (v${duplicate.currentVersion}). Switch to 'Publish New Version' to save an update without creating a duplicate.`,
      );
      return;
    }

    const payloadFormat: 'JSON' | 'YAML' =
      this.editorMode() === 'structured' ? 'JSON' : this.format();
    const content =
      this.editorMode() === 'structured' ? this.structuredJsonPreview() : this.rawContent();
    const sourceName =
      this.sourceName().trim() ||
      `${this.editorMode() === 'structured' ? this.kbId() || 'kb' : 'upload'}.${payloadFormat.toLowerCase()}`;

    if (!content.trim()) {
      this.submissionError.set('Please upload a file, enter YAML/JSON content, or build a definition in the structured editor.');
      return;
    }

    if (this.submitMode() === 'update' && !this.targetKbId().trim()) {
      this.submissionError.set('Select the existing knowledge base you want to publish a new version for.');
      return;
    }

    this.submitting.set(true);
    const request$ =
      this.submitMode() === 'update'
        ? this.kbService.publishNewVersion(this.targetKbId().trim(), {
            format: payloadFormat,
            content,
            sourceName,
          })
        : this.kbService.register({ format: payloadFormat, content, sourceName });

    request$.subscribe({
      next: (record) => {
        this.savedResult.set(record);
        this.submitting.set(false);
        this.notifications.success(
          this.submitMode() === 'update' ? 'New version published' : 'Knowledge base registered',
          `${record.knowledgeBaseId} saved as version v${record.versionNumber}.`,
        );
        this.kbService.listAll().subscribe({
          next: (list) => this.existingKbs.set(list),
          error: () => {},
        });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof FieApiError) {
          this.submissionError.set(err.message);
          this.submissionErrorCode.set(err.code);
          this.validationIssues.set(extractIssueDetails(err.details));
        } else if (err instanceof Error) {
          this.submissionError.set(err.message);
        } else {
          this.submissionError.set('Knowledge base submission failed.');
        }
      },
    });
  }

  protected clearFeedback(): void {
    this.submissionError.set(null);
    this.submissionErrorCode.set(null);
    this.validationIssues.set([]);
    this.savedResult.set(null);
  }

  private buildStructuredObject(): Record<string, unknown> {
    const provenanceSource = this.provSource().trim();
    const kb: Record<string, unknown> = {
      id: this.kbId().trim(),
      name: this.kbName().trim() || null,
      description: this.kbDescription().trim() || null,
      schemaVersion: this.kbSchemaVersion().trim() || '1.0.0',
      knowledgeVersion: this.kbVersion().trim() || '1.0.0',
      domain: this.kbDomain().trim() || null,
    };

    if (provenanceSource) {
      kb['provenance'] = {
        source: provenanceSource,
        sourceType: this.provSourceType(),
        reference: this.provReference().trim() || null,
        verified: this.provVerified(),
        notes: this.provNotes().trim() || null,
      };
    }

    kb['components'] = this.components().map((c) => ({
      id: c.id.trim(),
      name: c.name.trim() || null,
      type: c.type.trim() || null,
      category: c.category.trim() || null,
      description: c.description.trim() || null,
    }));

    kb['relationships'] = this.relationships().map((r) => ({
      id: r.id.trim(),
      sourceComponentId: r.sourceComponentId.trim(),
      targetComponentId: r.targetComponentId.trim(),
      relationshipType: r.relationshipType.trim(),
      description: r.description.trim() || null,
    }));

    kb['rules'] = this.rules().map((r) => {
      const conclusion: Record<string, unknown> = {
        code: r.conclusionCode.trim(),
        message: r.conclusionMessage.trim() || null,
        severity: r.severity,
      };
      if (r.derivedFactName.trim()) {
        conclusion['derivedFactName'] = r.derivedFactName.trim();
        conclusion['derivedFactValue'] = this.parseLooseValue(r.derivedFactValueText);
      }

      return {
        id: r.id.trim(),
        name: r.name.trim() || null,
        description: r.description.trim() || null,
        severity: r.severity,
        enabled: r.enabled,
        conditions: r.conditions.map((c) => {
          const cond: Record<string, unknown> = {
            field: c.field.trim(),
            operator: c.operator.trim(),
            description: c.description.trim() || null,
          };
          if (!this.isUnaryOperator(c.operator)) {
            cond['expectedValue'] = this.parseLooseValue(c.expectedValueText);
          }
          return cond;
        }),
        conclusion,
        explanation: r.explanation.trim() || null,
        recommendation: r.recommendation.trim() || null,
      };
    });

    return kb;
  }

  private populateStructuredFromDefinition(def: unknown): void {
    if (!def || typeof def !== 'object') {
      return;
    }
    const obj = def as Record<string, unknown>;
    this.kbId.set(typeof obj['id'] === 'string' ? obj['id'] : '');
    this.kbName.set(typeof obj['name'] === 'string' ? obj['name'] : '');
    this.kbDescription.set(typeof obj['description'] === 'string' ? obj['description'] : '');
    this.kbDomain.set(typeof obj['domain'] === 'string' ? obj['domain'] : '');
    this.kbSchemaVersion.set(typeof obj['schemaVersion'] === 'string' ? obj['schemaVersion'] : '1.0.0');
    this.kbVersion.set(typeof obj['knowledgeVersion'] === 'string' ? obj['knowledgeVersion'] : '1.0.0');

    const prov = obj['provenance'] as Record<string, unknown> | undefined;
    if (prov && typeof prov === 'object') {
      this.provSource.set(typeof prov['source'] === 'string' ? prov['source'] : '');
      this.provSourceType.set(
        typeof prov['sourceType'] === 'string' ? (prov['sourceType'] as SourceType) : 'DOCUMENTATION',
      );
      this.provReference.set(typeof prov['reference'] === 'string' ? prov['reference'] : '');
      this.provVerified.set(Boolean(prov['verified']));
      this.provNotes.set(typeof prov['notes'] === 'string' ? prov['notes'] : '');
    }

    const comps = Array.isArray(obj['components']) ? obj['components'] : [];
    this.components.set(
      comps.map((c) => {
        const item = c as Record<string, unknown>;
        return {
          id: typeof item['id'] === 'string' ? item['id'] : '',
          name: typeof item['name'] === 'string' ? item['name'] : '',
          type: typeof item['type'] === 'string' ? item['type'] : '',
          category: typeof item['category'] === 'string' ? item['category'] : '',
          description: typeof item['description'] === 'string' ? item['description'] : '',
        };
      }),
    );

    const rels = Array.isArray(obj['relationships']) ? obj['relationships'] : [];
    this.relationships.set(
      rels.map((r) => {
        const item = r as Record<string, unknown>;
        return {
          id: typeof item['id'] === 'string' ? item['id'] : '',
          sourceComponentId: typeof item['sourceComponentId'] === 'string' ? item['sourceComponentId'] : '',
          targetComponentId: typeof item['targetComponentId'] === 'string' ? item['targetComponentId'] : '',
          relationshipType: getRelationshipTypeValue(item['relationshipType'] as string | { value: string }),
          description: typeof item['description'] === 'string' ? item['description'] : '',
        };
      }),
    );

    const rawRules = Array.isArray(obj['rules']) ? obj['rules'] : [];
    this.rules.set(
      rawRules.map((r) => {
        const item = r as Record<string, unknown>;
        const conc = (item['conclusion'] ?? {}) as Record<string, unknown>;
        const conds = Array.isArray(item['conditions']) ? item['conditions'] : [];
        return {
          id: typeof item['id'] === 'string' ? item['id'] : '',
          name: typeof item['name'] === 'string' ? item['name'] : '',
          description: typeof item['description'] === 'string' ? item['description'] : '',
          severity:
            typeof item['severity'] === 'string' ? (item['severity'] as KnowledgeSeverity) : 'WARNING',
          enabled: item['enabled'] !== false,
          conclusionCode: typeof conc['code'] === 'string' ? conc['code'] : typeof item['conclusion'] === 'string' ? item['conclusion'] : '',
          conclusionMessage: typeof conc['message'] === 'string' ? conc['message'] : '',
          derivedFactName: typeof conc['derivedFactName'] === 'string' ? conc['derivedFactName'] : '',
          derivedFactValueText:
            conc['derivedFactValue'] !== undefined && conc['derivedFactValue'] !== null
              ? JSON.stringify(conc['derivedFactValue'])
              : '',
          explanation: typeof item['explanation'] === 'string' ? item['explanation'] : '',
          recommendation: typeof item['recommendation'] === 'string' ? item['recommendation'] : '',
          conditions: conds.map((c) => {
            const cObj = c as Record<string, unknown>;
            const rawExpected = cObj['expectedValue'] ?? cObj['value'];
            return {
              field: typeof cObj['field'] === 'string' ? cObj['field'] : typeof cObj['fact'] === 'string' ? cObj['fact'] : '',
              operator: getOperatorCode(cObj['operator'] as string | { code: string }),
              expectedValueText:
                rawExpected !== undefined && rawExpected !== null
                  ? typeof rawExpected === 'string'
                    ? rawExpected
                    : JSON.stringify(rawExpected)
                  : '',
              description: typeof cObj['description'] === 'string' ? cObj['description'] : '',
            };
          }),
        };
      }),
    );
  }

  private parseLooseValue(raw: string): unknown {
    const trimmed = raw.trim();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;
    if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return raw;
      }
    }
    return raw;
  }

  private countYamlSectionItems(text: string, sectionKey: string): number {
    const lines = text.split(/\r?\n/);
    let inSection = false;
    let count = 0;
    const sectionHeader = new RegExp(`^${sectionKey}:\\s*$`);
    for (const line of lines) {
      if (sectionHeader.test(line)) {
        inSection = true;
        continue;
      }
      if (inSection) {
        if (/^[a-zA-Z0-9_-]+:/.test(line)) {
          break;
        }
        if (/^\s{2}-\s+id:/.test(line) || /^-\s+id:/.test(line)) {
          count++;
        }
      }
    }
    return count;
  }
}
