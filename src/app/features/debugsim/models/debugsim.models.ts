export type BuiltinTechnologyId = 'JSP' | 'CORE_JAVA' | 'SPRING_BOOT' | 'ANGULAR';
export type TechnologyId = string;
export type DifficultyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type IncidentSeverity = 'SEV-1' | 'SEV-2' | 'SEV-3';
export type CodeLanguage =
  | 'java'
  | 'html'
  | 'xml'
  | 'typescript'
  | 'javascript'
  | 'sql'
  | 'json'
  | 'ini'
  | 'yaml';
export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
export type EvidenceCategory =
  | 'APPLICATION_LOGS'
  | 'API_REQUESTS'
  | 'API_RESPONSES'
  | 'DATABASE_TRACES'
  | 'CONFIGURATION'
  | 'DEPLOYMENT_HISTORY'
  | 'SOURCE_CODE'
  | 'SYSTEM_EVENTS';
export type PublicationStatus = 'draft' | 'published';
export type SessionStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type WorkspaceTab = 'CODE' | 'LOGS' | 'EVIDENCE' | 'FINDINGS';
export type FontSizeSetting = 'small' | 'default' | 'large' | 'xlarge';
export type TourType = 'COMPLETE' | 'DASHBOARD' | 'WORKSPACE';
export type MentorActionType =
  | 'ASK_HINT'
  | 'EXPLAIN_ERROR'
  | 'WHAT_NEXT'
  | 'CHALLENGE_HYPOTHESIS'
  | 'SHOW_RELATED_EVIDENCE'
  | 'EXPLAIN_STACK_TRACE'
  | 'FREEFORM';

export type HypothesisFeedbackStatus =
  | 'SUPPORTED'
  | 'CONTRADICTED'
  | 'UNVERIFIED'
  | 'IRRELEVANT';

export type SimulationOutcome = 'PASS' | 'FAIL' | 'PARTIAL' | 'NEW_ERROR';

export interface TrackMetadata {
  id: TechnologyId;
  code: string;
  name: string;
  shortDescription: string;
  focusAreas: string[];
  folderSlug?: string;
  isBuiltin?: boolean;
  isCustom?: boolean;
  scenarioCount?: number;
  completedCount?: number;
}

export interface ScenarioSummary {
  id: string;
  courseId: string;
  technology: TechnologyId;
  title: string;
  shortDescription: string;
  plainDescription?: string;
  category?: string;
  difficulty: DifficultyLevel;
  severity: IncidentSeverity;
  status: PublicationStatus;
  affectedApplication?: string;
  environment?: string;
  estimatedMinutes: number;
  sessionStatus: SessionStatus;
  totalScore: number | null;
  elapsedSeconds: number;
}

export interface ScenarioBriefing {
  id: string;
  title: string;
  technology: TechnologyId;
  difficulty: DifficultyLevel;
  severity: IncidentSeverity;
  estimatedMinutes: number;
  affectedApplication?: string;
  environment?: string;
  plainDescription?: string;
  shortDescription: string;
  description?: string;
  businessImpact?: string;
  initialObservations: string[];
  learningObjectives?: string[];
  skillsTested?: string[];
  hasExistingSession: boolean;
  sessionStatus: SessionStatus;
  hasLoggedActions: boolean;
}

export interface SourceFile {
  id: string;
  path: string;
  name: string;
  language: CodeLanguage;
  content: string;
  highlightedLines?: number[];
  description?: string;
  initiallyVisible?: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  stackTrace?: string;
  tags?: string[];
  relatedFileId?: string;
  relatedLine?: number;
}

export interface EvidenceViewItem {
  id: string;
  title: string;
  category: EvidenceCategory;
  initiallyHidden: boolean;
  locked: boolean;
  unlockActionLabel?: string;
  summary?: string;
  details?: string;
  timestamp?: string;
  relatedFiles?: string[];
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  category: 'DEPLOYMENT' | 'TRAFFIC' | 'ERROR' | 'DIAGNOSTIC' | 'SYSTEM';
  details: string;
  suspicious?: boolean;
  relatedEvidenceId?: string;
}

export interface SimulationOption {
  value: string;
  label: string;
  outcome?: SimulationOutcome;
  output?: string;
  explanation?: string;
}

export interface SimulationRule {
  id: string;
  title: string;
  filePath: string;
  fieldName: string;
  currentValue: string;
  options: SimulationOption[];
}

export interface SimulationResultRecord {
  value: string;
  outcome: SimulationOutcome;
  output: string;
}

export interface ActionLogEntry {
  id: string;
  sessionId: string;
  actionType: string;
  detail: string;
  createdAt: string;
}

export interface MentorMessage {
  id: string;
  sessionId?: string;
  role: 'USER' | 'MENTOR';
  actionType?: MentorActionType;
  content: string;
  timestamp: string;
  referencedEvidenceIds?: string[];
  followUpSuggestions?: string[];
  pipelineMeta?: {
    intent?: string;
    usedFollowUpResolution?: boolean;
    isOutOfScope?: boolean;
    [key: string]: unknown;
  };
}

export interface MentorResponse {
  userMessage: MentorMessage;
  mentorReply: MentorMessage;
  revealedHintLevel: number;
  activeTopicLabel?: string | null;
}

export interface HypothesisOption {
  id: string;
  label: string;
  summary?: string;
}

export interface HypothesisConfig {
  question: string;
  firstQuestion: string;
  options: HypothesisOption[];
}

export interface ObservationOption {
  id: string;
  label: string;
  description?: string;
  category?: 'SYMPTOM' | 'CODE' | 'LOG' | 'EVIDENCE' | 'BUSINESS_RULE' | string;
}

export interface StructuredHypothesisFeedbackItem {
  optionId: string;
  label: string;
  status: HypothesisFeedbackStatus;
  feedback: string;
}

export interface StructuredHypothesisState {
  selectedOptionIds: string[];
  priorityOptionId: string;
  selectedObservationIds: string[];
  evaluatedAt?: string | null;
  feedbackItems: StructuredHypothesisFeedbackItem[];
  priorityFeedback?: string | null;
}

export interface LearnerHint {
  id: string;
  level: number;
  title: string;
  content: string;
  scorePenalty: number;
}

export interface LearnerSession {
  id: string;
  scenarioId: string;
  isPreview: boolean;
  status: SessionStatus;
  startedAt: string;
  lastUpdatedAt: string;
  elapsedSeconds: number;
  activeFileId: string | null;
  openedFileIds: string[];
  inspectedEvidenceIds: string[];
  unlockedEvidenceIds: string[];
  inspectedTimelineIds: string[];
  revealedHintLevel: number;
  hypotheses: Record<string, unknown>[];
  structuredHypotheses: StructuredHypothesisState;
  notes: Record<string, unknown>[];
  simulationResults: Record<string, SimulationResultRecord>;
  totalScore: number | null;
  activeTopicLabel?: string | null;
  actionLog?: ActionLogEntry[];
}

export interface WorkspacePayload {
  scenario: ScenarioBriefing;
  sourceFiles: SourceFile[];
  logs: LogEntry[];
  evidence: EvidenceViewItem[];
  timeline: TimelineEvent[];
  hints: LearnerHint[];
  totalHintCount: number;
  hypothesisConfig: HypothesisConfig;
  observations: ObservationOption[];
  simulationRules: SimulationRule[];
  session: LearnerSession;
  mentorMessages: MentorMessage[];
  activeTopicLabel?: string | null;
}

export interface UnlockEvidenceResponse {
  session: LearnerSession;
  unlockedEvidence?: EvidenceViewItem;
}

export interface EvaluateHypothesesResponse {
  structuredHypotheses: StructuredHypothesisState;
  session: LearnerSession;
}

export interface RunSimulationResponse {
  ruleId: string;
  selectedOption: SimulationOption;
  session: LearnerSession;
}

export interface SubmissionChoice {
  id: string;
  label: string;
  description?: string;
}

export interface SubmissionEvidenceChoice {
  id: string;
  title: string;
  label: string;
  category: EvidenceCategory;
  sourceReference?: string;
  shortDescription?: string;
  inspected: boolean;
}

export interface SubmissionOptionsPayload {
  scenarioId: string;
  scenarioTitle: string;
  rootCausePrompt: string;
  rootCauseOptions: SubmissionChoice[];
  evidenceOptions: SubmissionEvidenceChoice[];
  edgeCaseOptions: SubmissionChoice[];
  resolutionOptions: SubmissionChoice[];
  preventionOptions: SubmissionChoice[];
  carriedHypotheses: StructuredHypothesisState;
  hypothesisOptions: HypothesisOption[];
}

export interface RootCauseSubmission {
  selectedRootCauseId: string;
  supportingEvidenceIds: string[];
  selectedEdgeCaseIds: string[];
  selectedResolutionId: string;
  selectedPreventionIds: string[];
  finalSummary: string;
  carriedHypothesisIds?: string[];
  carriedPriorityHypothesisId?: string;
}

export interface SummaryEvaluationResult {
  totalScore: number;
  breakdown: {
    rootCauseExplanation: number;
    technicalEvidence: number;
    sourceCodePrecision: number;
    technicalTerminology: number;
    fixAndPrevention: number;
  };
  correctConceptsIdentified: string[];
  evidenceReferenced: string[];
  missingTechnicalDetails: string[];
  incorrectAssumptions: string[];
  suggestions: string[];
  evaluatedFromScenarioData?: boolean;
}

export interface ScoreBreakdown {
  rootCauseScore: number;
  hypothesisScore: number;
  evidenceScore: number;
  edgeCaseScore: number;
  resolutionScore: number;
  methodologyScore: number;
  summaryScore: number;
  hintPenalty: number;
  totalScore: number;
  notes: string[];
}

export interface EvaluationReport {
  scenarioId: string;
  scenarioTitle: string;
  technology: TechnologyId;
  difficulty: DifficultyLevel;
  score: ScoreBreakdown;
  isRootCauseCorrect: boolean;
  isResolutionCorrect: boolean;
  summaryEvaluation?: SummaryEvaluationResult;
  rootCauseExplanation: string;
  expectedResolution: string;
  preventiveRecommendations: string[];
  timeSpentSeconds: number;
  hintsUsed: number;
  unlockedEvidenceCount: number;
  totalHiddenEvidenceCount: number;
  missedEvidenceTitles: string[];
  incorrectAssumptions: string[];
  correctlyRejectedHypotheses: string[];
  learnerInvestigationSteps: string[];
  recommendedInvestigationSteps: string[];
  improvementRecommendations: string[];
  generatedAt: string;
}

export interface UserPreferences {
  userId?: string;
  selectedTechnology: TechnologyId | null;
  selectedDifficulty: DifficultyLevel | null;
  lastActiveScenarioId: string | null;
  webLlmEnabled?: boolean;
  guidedMode: boolean;
  fontSize: FontSizeSetting;
  onboardingCompleted: boolean;
  onboardingSkipped: boolean;
  lastCompletedTutorial: TourType | null;
  updatedAt?: string;
}

/* Trainer DTOs */

export interface CourseRecord {
  id: string;
  title: string;
  technology: TechnologyId;
  description: string;
  version: number;
  status: PublicationStatus;
  lastModified: string;
}

export interface ScenarioRecord {
  id: string;
  courseId: string;
  technology: TechnologyId;
  title: string;
  shortDescription: string;
  plainDescription?: string;
  category?: string;
  difficulty: DifficultyLevel;
  severity: IncidentSeverity;
  status: PublicationStatus;
  affectedApplication?: string;
  environment?: string;
  estimatedMinutes: number;
  schemaVersion: string;
  version: number;
  payload: Record<string, unknown>;
  rawUploaded?: Record<string, unknown> | null;
  isBundledDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrainerCourseEntry {
  course: CourseRecord;
  scenarios: ScenarioRecord[];
}

export interface ValidationPreviewSummary {
  title: string;
  technology: TechnologyId;
  version: number;
  scenarioCount: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  kind?: 'single' | 'course' | null;
  detectedTechnology?: TechnologyId | null;
  previewSummary?: ValidationPreviewSummary | null;
}

export interface DebugSimIngestionItem {
  incidentId: string;
  outcome: string;
  status: string;
  version: number;
  indexed: boolean;
  fts5Enabled: boolean;
  searchEngine: string;
}

export interface DebugSimIngestionSummary {
  totalScenarios: number;
  registered: number;
  updated: number;
  unchanged: number;
  indexed: boolean;
  fts5Enabled: boolean;
  searchEngine: string;
  items: DebugSimIngestionItem[];
}

export interface ImportResult {
  importId: number;
  kind: 'single' | 'course';
  detectedTechnology: TechnologyId;
  course: CourseRecord;
  scenario?: ScenarioRecord;
  scenarios?: ScenarioRecord[];
  scenarioCount: number;
  ingestion?: DebugSimIngestionSummary;
}

export interface CreateTrackResponse {
  track: TrackMetadata;
  course: CourseRecord;
  starterScenario: ScenarioRecord;
}

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = [
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
];

export const CODE_LANGUAGES: readonly CodeLanguage[] = [
  'java',
  'html',
  'xml',
  'typescript',
  'javascript',
  'sql',
  'json',
  'ini',
  'yaml',
];

export const LOG_LEVELS: readonly LogLevel[] = ['ERROR', 'WARN', 'INFO', 'DEBUG'];

export const EVIDENCE_CATEGORIES: readonly EvidenceCategory[] = [
  'APPLICATION_LOGS',
  'API_REQUESTS',
  'API_RESPONSES',
  'DATABASE_TRACES',
  'CONFIGURATION',
  'DEPLOYMENT_HISTORY',
  'SOURCE_CODE',
  'SYSTEM_EVENTS',
];

export const INCIDENT_SEVERITIES: readonly IncidentSeverity[] = ['SEV-1', 'SEV-2', 'SEV-3'];

export const FONT_SCALE_ORDER: readonly FontSizeSetting[] = [
  'small',
  'default',
  'large',
  'xlarge',
];

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTrackLabel(tech: string | null | undefined): string {
  if (!tech) return 'Unknown';
  return tech.replace(/_/g, ' ');
}

export function formatDifficultyLabel(diff: string | null | undefined): string {
  if (!diff) return 'All';
  return diff.charAt(0).toUpperCase() + diff.slice(1).toLowerCase();
}
