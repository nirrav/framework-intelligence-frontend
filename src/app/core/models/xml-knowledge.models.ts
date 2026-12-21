import { Provenance, RuleConclusion, RuleDefinition, RuleOperatorValue } from './api.models';

export type BatchStatus =
  | 'UPLOADED'
  | 'VALIDATING'
  | 'VALIDATION_FAILED'
  | 'READY'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED';

export type XmlDiagnosticSeverity = 'INFO' | 'WARNING' | 'ERROR';

export type XmlDiagnosticCategory =
  | 'XML_PARSE_ERROR'
  | 'UNSUPPORTED_FORMAT'
  | 'SCHEMA_VALIDATION'
  | 'MISSING_REFERENCE'
  | 'DUPLICATE_RECORD'
  | 'SCOPE_CONFLICT'
  | 'PERSISTENCE_ERROR'
  | 'IMPORT_CONFLICT';

export interface ImportBatch {
  id: string;
  knowledgeBaseId?: string | null;
  sourceFilename: string;
  xmlSha256: string;
  schemaVersion?: string | null;
  status: BatchStatus;
  uploadedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  recordsDiscovered: number;
  recordsImported: number;
  recordsSkipped: number;
  errorCount: number;
  warningCount: number;
  resultingVersion?: number | null;
  uploadedBy?: string | null;
  summaryMessage?: string | null;
}

export interface ImportBatchDiagnostic {
  id: number;
  batchId: string;
  severity: XmlDiagnosticSeverity;
  category: XmlDiagnosticCategory;
  section?: string | null;
  recordId?: string | null;
  field?: string | null;
  message: string;
  createdAt: string;
}

export interface BatchWithDiagnostics {
  batch: ImportBatch;
  diagnostics: ImportBatchDiagnostic[];
}

export interface OneClickImportResponse {
  batchId: string;
  knowledgeBaseId?: string | null;
  sourceFilename: string;
  status: BatchStatus;
  validationSummary?: string | null;
  recordsDiscovered: number;
  recordsImported: number;
  recordsSkipped: number;
  errorCount: number;
  warningCount: number;
  resultingVersion?: number | null;
  duplicate: boolean;
  diagnostics: ImportBatchDiagnostic[];
}

export type KnowledgeSectionName =
  | 'metadataRecords'
  | 'uiMetadataProperties'
  | 'dataElements'
  | 'labels'
  | 'lookups'
  | 'lookupDataGroups';

export type ExplorerSectionKey = KnowledgeSectionName | 'relationships' | 'rules';

export interface KnowledgeScopeFilter {
  company?: string;
  configVersion?: string;
  context?: string;
}

export interface BaseSectionRecord {
  id: string;
  company?: string | null;
  configVersion?: string | null;
  context?: string | null;
  description?: string | null;
  attributes: Record<string, unknown>;
  provenance?: Provenance | null;
  verified: boolean;
}

export interface MetadataRecordRow extends BaseSectionRecord {
  metadataCode: string;
  objectName?: string | null;
  attributeCode?: string | null;
  fieldType?: string | null;
  metadataType?: string | null;
}

export interface UiMetadataPropertyRow extends BaseSectionRecord {
  metadataCode: string;
  propertyCode: string;
  propertyValue?: string | null;
}

export interface DataElementRow extends BaseSectionRecord {
  attributeCode: string;
  attributeType?: string | null;
  entityFieldType?: string | null;
  parentDataElement?: string | null;
  lookupCode?: string | null;
}

export interface LabelTranslationRow {
  language: string;
  value: string;
  tooltip?: string | null;
  company?: string | null;
  configVersion?: string | null;
  attributes: Record<string, unknown>;
  verified: boolean;
}

export interface LabelRecordRow extends BaseSectionRecord {
  labelKey: string;
  sourceCode?: string | null;
  translations: LabelTranslationRow[];
}

export interface LookupRecordRow extends BaseSectionRecord {
  lookupKey: string;
  lookupType?: string | null;
  entityName?: string | null;
}

export interface LookupValueRow {
  code: string;
  label?: string | null;
  defaultFlag?: string | null;
  sortOrder?: number | null;
  company?: string | null;
  configVersion?: string | null;
  context?: string | null;
  attributes: Record<string, unknown>;
  verified: boolean;
}

export interface LookupDataGroupRow extends BaseSectionRecord {
  lookupKey: string;
  values: LookupValueRow[];
}

export interface RelationshipConditionEntry {
  field: string;
  operator: RuleOperatorValue;
  expectedValue?: unknown;
  description?: string | null;
}

export interface DatabaseRelationship {
  id: string;
  sourceSection: string;
  sourceRef: string;
  targetSection: string;
  targetRef: string;
  relationshipType: string;
  company?: string | null;
  configVersion?: string | null;
  context?: string | null;
  description?: string | null;
  conditions: (RelationshipConditionEntry | Record<string, unknown>)[];
  metadata: Record<string, unknown>;
  provenance?: Provenance | null;
  verified: boolean;
}

export interface DatabaseRule {
  definition: RuleDefinition;
  priority: number;
  company?: string | null;
  configVersion?: string | null;
  context?: string | null;
  allConclusions: RuleConclusion[];
}

export const TERMINAL_BATCH_STATUSES: readonly BatchStatus[] = [
  'VALIDATION_FAILED',
  'READY',
  'COMPLETED',
  'FAILED',
];

export function isTerminalBatchStatus(status: BatchStatus): boolean {
  return TERMINAL_BATCH_STATUSES.includes(status);
}

export const EXPLORER_SECTIONS: readonly { key: ExplorerSectionKey; label: string }[] = [
  { key: 'metadataRecords', label: 'Metadata Records' },
  { key: 'uiMetadataProperties', label: 'UI Metadata Properties' },
  { key: 'dataElements', label: 'Data Elements' },
  { key: 'labels', label: 'Labels' },
  { key: 'lookups', label: 'Lookups' },
  { key: 'lookupDataGroups', label: 'Lookup Data' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'rules', label: 'Rules' },
];
