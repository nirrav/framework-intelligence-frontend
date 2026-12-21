export type KnowledgeSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

export type SourceType =
  | 'DOCUMENTATION'
  | 'SOURCE_CODE'
  | 'DATABASE_SCHEMA'
  | 'DEVELOPER_EXPLANATION'
  | 'OBSERVATION'
  | 'INFERENCE'
  | 'UNKNOWN';

export type FactStatus = 'OBSERVED' | 'CONFIRMED' | 'REJECTED';

export type FactValueType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'NULL' | 'OBJECT' | 'ARRAY';

export type InvestigationStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';

export type InferenceExecutionMode = 'FORWARD';

export type InferenceExecutionStatus = 'COMPLETED' | 'COMPLETED_WITH_WARNINGS' | 'FAILED';

export type InferenceTerminationReason =
  | 'CONVERGED'
  | 'NO_ENABLED_RULES'
  | 'MAX_ITERATIONS_REACHED'
  | 'MAX_DERIVED_FACTS_REACHED'
  | 'PERSISTENCE_FAILED'
  | 'PRECONDITION_FAILED';

export type RuleEvaluationStatus =
  | 'MATCHED'
  | 'NOT_MATCHED'
  | 'DISABLED'
  | 'ERROR'
  | 'UNSUPPORTED_OPERATOR';

export type ConditionEvaluationStatus =
  | 'MATCHED'
  | 'NOT_MATCHED'
  | 'MISSING_FACT'
  | 'TYPE_MISMATCH'
  | 'UNSUPPORTED_OPERATOR'
  | 'INVALID_CONDITION';

export type ConditionOutcomeCategory =
  | 'MATCHED'
  | 'KNOWN_FALSE'
  | 'UNKNOWN'
  | 'MISSING'
  | 'INVALID'
  | 'UNSUPPORTED';

export type CertaintyLevel =
  | 'SUPPORTED'
  | 'PARTIALLY_SUPPORTED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'CONFLICTING_EVIDENCE';

export type EvidenceKind = 'OBSERVED' | 'CONFIRMED' | 'DERIVED' | 'REJECTED' | 'MISSING';

export type ExplanationDetailLevel = 'SUMMARY' | 'STANDARD' | 'DETAILED';

export type ExplanationStatus = 'SUCCESS' | 'PARTIAL' | 'NOT_FOUND' | 'INVALID_REQUEST';

export type ValidationIssueSeverity = 'ERROR' | 'WARNING';

/**
 * Jackson may serialize Java record wrappers either as plain strings (canonical serializer)
 * or objects (`{ value: string }` / `{ code: string }`) in Spring Boot REST responses.
 */
export type RelationshipTypeValue = string | { value: string };
export type RuleOperatorValue = string | { code: string };

export interface Provenance {
  source: string;
  sourceType: SourceType;
  reference?: string | null;
  verified: boolean;
  confidence?: number | null;
  lastVerified?: string | null;
  notes?: string | null;
}

export interface KnowledgeMetadata {
  version?: string | null;
  tags: string[];
  customProperties: Record<string, unknown>;
  createdAt?: string | null;
  updatedAt?: string | null;
  verifiedBy?: string | null;
}

export interface ComponentDefinition {
  id: string;
  name?: string | null;
  type?: string | null;
  description?: string | null;
  category?: string | null;
  attributes: Record<string, unknown>;
  metadata: KnowledgeMetadata;
  provenance?: Provenance | null;
}

export interface RuleCondition {
  field: string;
  operator: RuleOperatorValue;
  expectedValue?: unknown;
  description?: string | null;
}

export interface RelationshipDefinition {
  id: string;
  sourceComponentId: string;
  targetComponentId: string;
  relationshipType: RelationshipTypeValue;
  description?: string | null;
  conditions: RuleCondition[];
  metadata: KnowledgeMetadata;
  provenance?: Provenance | null;
}

export interface RuleConclusion {
  code: string;
  message?: string | null;
  severity?: KnowledgeSeverity | null;
  attributes: Record<string, unknown>;
  derivedFactName?: string | null;
  derivedFactValue?: unknown;
}

export interface RuleDefinition {
  id: string;
  name?: string | null;
  description?: string | null;
  severity: KnowledgeSeverity;
  conditions: RuleCondition[];
  conclusion?: RuleConclusion | null;
  explanation?: string | null;
  recommendation?: string | null;
  metadata: KnowledgeMetadata;
  provenance?: Provenance | null;
  enabled: boolean;
}

export interface KnowledgeBaseDefinition {
  id: string;
  name?: string | null;
  description?: string | null;
  schemaVersion?: string | null;
  knowledgeVersion?: string | null;
  domain?: string | null;
  components: ComponentDefinition[];
  relationships: RelationshipDefinition[];
  rules: RuleDefinition[];
  metadata: KnowledgeMetadata;
  provenance?: Provenance | null;
}

export interface KnowledgeBaseSummary {
  id: string;
  name?: string | null;
  description?: string | null;
  schemaVersion?: string | null;
  knowledgeVersion?: string | null;
  domain?: string | null;
  currentVersion: number;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeBaseVersionInfo {
  knowledgeBaseId: string;
  versionNumber: number;
  knowledgeVersion?: string | null;
  verified: boolean;
  current: boolean;
  createdAt: string;
}

export interface KnowledgeBaseVersionRecord {
  knowledgeBaseId: string;
  versionNumber: number;
  current: boolean;
  createdAt: string;
  knowledgeBase: KnowledgeBaseDefinition;
}

export interface KnowledgeBaseUploadRequest {
  format: 'JSON' | 'YAML';
  content: string;
  sourceName?: string;
}

export interface Investigation {
  id: string;
  name: string;
  description?: string | null;
  knowledgeBaseId: string;
  knowledgeBaseVersion: number;
  status: InvestigationStatus;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
}

export interface CreateInvestigationRequest {
  id?: string;
  name: string;
  description?: string;
  knowledgeBaseId: string;
  knowledgeBaseVersion: number;
  metadata?: Record<string, unknown>;
}

export interface UpdateInvestigationRequest {
  name: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

export interface InvestigationFact {
  id: string;
  investigationId: string;
  name: string;
  value: unknown;
  valueType: FactValueType;
  status: FactStatus;
  provenance?: Provenance | null;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, unknown>;
}

export interface AddFactRequest {
  id?: string;
  name: string;
  value: unknown;
  provenance?: Provenance;
  verified?: boolean;
  metadata?: Record<string, unknown>;
}

export interface UpdateFactRequest {
  value?: unknown;
  provenance?: Provenance;
  verified?: boolean;
  metadata?: Record<string, unknown>;
}

export interface ChangeFactStatusRequest {
  status: FactStatus;
}

export interface ExecuteInferenceRequest {
  expectedKnowledgeBaseId?: string;
  expectedKnowledgeBaseVersion?: number;
  maxIterations?: number;
  maxDerivedFacts?: number;
}

export interface InferenceDiagnostic {
  code: string;
  severity: KnowledgeSeverity;
  ruleId?: string | null;
  field?: string | null;
  message: string;
}

export interface ConditionEvaluationResult {
  field: string;
  operator: RuleOperatorValue;
  expectedValue?: unknown;
  actualValue?: unknown;
  factPresent: boolean;
  status: ConditionEvaluationStatus;
  matched: boolean;
  message?: string | null;
}

export interface RuleEvaluationResult {
  ruleId: string;
  ruleName?: string | null;
  evaluated: boolean;
  matched: boolean;
  status: RuleEvaluationStatus;
  iteration: number;
  conditionResults: ConditionEvaluationResult[];
  diagnostics: InferenceDiagnostic[];
}

export interface InferenceExecutionResult {
  executionId: string;
  investigationId?: string | null;
  knowledgeBaseId?: string | null;
  knowledgeBaseVersion?: number | null;
  mode: InferenceExecutionMode;
  status: InferenceExecutionStatus;
  terminationReason: InferenceTerminationReason;
  startedAt: string;
  endedAt: string;
  rulesEvaluated: number;
  rulesMatched: number;
  factsDerived: number;
  iterations: number;
  ruleEvaluations: RuleEvaluationResult[];
  derivedFacts: InvestigationFact[];
  diagnostics: InferenceDiagnostic[];
}

export interface GenerateExplanationRequest {
  detailLevel?: ExplanationDetailLevel;
  targetDerivedFactId?: string;
  targetConclusionCode?: string;
}

export interface ExplanationRequest {
  executionId?: string | null;
  investigationId?: string | null;
  targetDerivedFactId?: string | null;
  targetConclusionCode?: string | null;
  detailLevel?: ExplanationDetailLevel | null;
}

export interface EvidenceItem {
  evidenceId: string;
  factId?: string | null;
  factName: string;
  value?: unknown;
  valueType?: FactValueType | null;
  factStatus?: FactStatus | null;
  kind: EvidenceKind;
  provenance?: Provenance | null;
  verified: boolean;
  derived: boolean;
  producingRuleId?: string | null;
  notes?: string | null;
}

export interface ConditionExplanation {
  field: string;
  operator: RuleOperatorValue;
  expectedValue?: unknown;
  actualValue?: unknown;
  factPresent: boolean;
  outcome: ConditionOutcomeCategory;
  matched: boolean;
  rawStatus: ConditionEvaluationStatus;
  summary: string;
  evidence?: EvidenceItem | null;
}

export interface ReasoningStep {
  sequence: number;
  iteration: number;
  ruleId: string;
  ruleName?: string | null;
  status: RuleEvaluationStatus;
  conditionResults: ConditionExplanation[];
  inputFacts: EvidenceItem[];
  derivedFacts: EvidenceItem[];
  conclusionCodes: string[];
  diagnostics: InferenceDiagnostic[];
}

export interface ReasoningTrace {
  executionId: string;
  investigationId?: string | null;
  knowledgeBaseId?: string | null;
  knowledgeBaseVersion?: number | null;
  status: InferenceExecutionStatus;
  terminationReason: InferenceTerminationReason;
  startedAt: string;
  endedAt: string;
  iterations: number;
  rulesEvaluated: number;
  rulesMatched: number;
  factsDerived: number;
  steps: ReasoningStep[];
}

export interface DerivationNode {
  stepNumber: number;
  factName: string;
  factId?: string | null;
  factValue?: unknown;
  ruleId?: string | null;
  ruleName?: string | null;
  conclusionCode?: string | null;
  inputs: EvidenceItem[];
  upstreamDerivations: DerivationNode[];
  linkComplete: boolean;
  missingLinkReason?: string | null;
}

export interface ExplanationDiagnostic {
  code: string;
  severity: KnowledgeSeverity;
  targetId?: string | null;
  message: string;
}

export interface RuleExplanation {
  ruleId: string;
  ruleName?: string | null;
  ruleDescription?: string | null;
  evaluated: boolean;
  matched: boolean;
  status: RuleEvaluationStatus;
  iteration: number;
  summary: string;
  conditionExplanations: ConditionExplanation[];
  inputFacts: EvidenceItem[];
  missingFacts: string[];
  unsupportedOperators: string[];
  typeMismatches: string[];
  diagnostics: InferenceDiagnostic[];
}

export interface ConclusionExplanation {
  conclusionCode: string;
  conclusionMessage?: string | null;
  severity?: KnowledgeSeverity | null;
  derivedFactId?: string | null;
  derivedFactName: string;
  derivedFactValue?: unknown;
  producingRuleId?: string | null;
  producingRuleName?: string | null;
  certainty: CertaintyLevel;
  certaintyRationale: string;
  supportingEvidence: EvidenceItem[];
  derivationChain?: DerivationNode | null;
  diagnostics: ExplanationDiagnostic[];
}

export interface ExplanationResult {
  status: ExplanationStatus;
  request?: ExplanationRequest | null;
  detailLevel?: ExplanationDetailLevel | null;
  summary?: string | null;
  reasoningTrace?: ReasoningTrace | null;
  ruleExplanations: RuleExplanation[];
  conclusionExplanations: ConclusionExplanation[];
  evidence: EvidenceItem[];
  diagnostics: ExplanationDiagnostic[];
  limitations: string[];
}

export interface ApiErrorResponse {
  timestamp?: string;
  status: number;
  code: string;
  message: string;
  details: unknown[];
}

export interface KnowledgeValidationIssueDetail {
  code?: string;
  severity?: ValidationIssueSeverity | string;
  targetType?: string;
  targetId?: string | null;
  field?: string;
  fieldPath?: string;
  line?: number | null;
  column?: number | null;
  message?: string;
}

export interface SuggestedFactField {
  name: string;
  label: string;
  inferredType: 'boolean' | 'string' | 'number' | 'any';
  suggestedValues: unknown[];
  usedByRules: { id: string; name: string }[];
  description: string;
}

export interface StandardOperatorOption {
  code: string;
  unary: boolean;
}

export const STANDARD_OPERATORS: readonly StandardOperatorOption[] = [
  { code: 'EQUALS', unary: false },
  { code: 'NOT_EQUALS', unary: false },
  { code: 'GREATER_THAN', unary: false },
  { code: 'GREATER_THAN_OR_EQUAL', unary: false },
  { code: 'LESS_THAN', unary: false },
  { code: 'LESS_THAN_OR_EQUAL', unary: false },
  { code: 'CONTAINS', unary: false },
  { code: 'NOT_CONTAINS', unary: false },
  { code: 'EXISTS', unary: true },
  { code: 'NOT_EXISTS', unary: true },
  { code: 'IN', unary: false },
  { code: 'NOT_IN', unary: false },
];

export const STANDARD_RELATIONSHIP_TYPES: readonly string[] = [
  'REFERENCES',
  'CONTAINS',
  'DEPENDS_ON',
  'IMPLEMENTS',
  'EXTENDS',
  'CALLS',
  'CONDITIONALLY_REFERENCES',
];

export const SOURCE_TYPES: readonly SourceType[] = [
  'DOCUMENTATION',
  'SOURCE_CODE',
  'DATABASE_SCHEMA',
  'DEVELOPER_EXPLANATION',
  'OBSERVATION',
  'INFERENCE',
  'UNKNOWN',
];

export const SEVERITY_LEVELS: readonly KnowledgeSeverity[] = ['INFO', 'WARNING', 'ERROR', 'CRITICAL'];
