export type IncidentStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED';

export type IncidentSourceFormat = 'DEBUGSIM_SCENARIO' | 'GENERIC_INCIDENT';

export type UploadOutcome =
  | 'IMPORTED'
  | 'UPDATED'
  | 'DUPLICATE_CONTENT'
  | 'DUPLICATE_ID'
  | 'SKIPPED_IDENTICAL'
  | 'VALIDATION_FAILED'
  | 'FAILED';

export type ConversationSenderType = 'DEVELOPER' | 'MENTOR';

export interface NormalizedIncident {
  id: string;
  title: string;
  technology: string;
  category: string;
  difficulty: string;
  severity: string;
  description: string;
  scenarioSummary: string;
  symptoms: string[];
  expectedBehavior: string;
  actualBehavior: string;
  sourceCodeSnippets: string[];
  fileNames: string[];
  classNames: string[];
  methodNames: string[];
  variableNames: string[];
  exceptionNames: string[];
  errorMessages: string[];
  stackTraces: string[];
  logMessages: string[];
  evidenceSummaries: string[];
  investigationSteps: string[];
  hints: string[];
  rootCause: string;
  resolution: string;
  correctedCode: string;
  preventiveRecommendations: string[];
  technicalConcepts: string[];
  tags: string[];
  dependencies: string[];
  relatedIncidentIds: string[];
}

export interface SearchResultItem {
  incidentId: string;
  title: string;
  technology: string;
  category: string;
  difficulty: string;
  status: IncidentStatus;
  tags: string[];
  matchedFields: string[];
  relevanceScore: number;
  matchExplanation: string;
  snippet: string;
}

export interface SearchResponse {
  query: string;
  searchEngine: string;
  page: number;
  size: number;
  totalHits: number;
  expandedConcepts: string[];
  results: SearchResultItem[];
}

export interface IncidentSearchParams {
  q?: string;
  technology?: string;
  category?: string;
  difficulty?: string;
  tags?: string[];
  sortBy?: string;
  page?: number;
  size?: number;
}

export interface DeveloperIncidentDetailView {
  id: string;
  title: string;
  technology: string;
  category: string;
  difficulty: string;
  severity: string;
  description: string;
  scenarioSummary: string;
  symptoms: string[];
  expectedBehavior: string;
  actualBehavior: string;
  errorMessages: string[];
  exceptionNames: string[];
  stackTraces: string[];
  logMessages: string[];
  sourceCodeSnippets: string[];
  fileNames: string[];
  evidenceSummaries: string[];
  investigationSteps: string[];
  rootCause: string;
  resolution: string;
  correctedCode: string;
  preventiveRecommendations: string[];
  technicalConcepts: string[];
  tags: string[];
  dependencies: string[];
  relatedIncidentIds: string[];
  publishedAt?: string | null;
  updatedAt: string;
}

export interface TrainerIncidentDetailView {
  id: string;
  title: string;
  technology: string;
  category: string;
  difficulty: string;
  severity: string;
  status: IncidentStatus;
  description: string;
  contentSha256: string;
  currentVersion: number;
  sourceFormat: IncidentSourceFormat;
  originalFilename?: string | null;
  tags: string[];
  normalized: NormalizedIncident;
  uploadedBy?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentSummaryView {
  id: string;
  title: string;
  technology: string;
  category: string;
  difficulty: string;
  severity: string;
  status: IncidentStatus;
  description: string;
  currentVersion: number;
  tags: string[];
  publishedAt?: string | null;
  updatedAt: string;
}

export interface IncidentVersionRecord {
  id: number;
  incidentId: string;
  versionNumber: number;
  contentSha256: string;
  originalJson: string;
  changeNote?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface IncidentUploadRecord {
  id: number;
  incidentId?: string | null;
  originalFilename?: string | null;
  contentSha256?: string | null;
  sourceFormat?: string | null;
  outcome: UploadOutcome;
  message: string;
  diagnostics: string[];
  uploadedBy?: string | null;
  createdAt: string;
}

export interface IncidentValidationReport {
  valid: boolean;
  detectedFormat?: IncidentSourceFormat | null;
  incidentId?: string | null;
  title?: string | null;
  technology?: string | null;
  category?: string | null;
  difficulty?: string | null;
  contentSha256?: string | null;
  duplicateId: boolean;
  duplicateContent: boolean;
  duplicateOfIncidentId?: string | null;
  errors: string[];
  warnings: string[];
}

export interface IncidentUploadResponse {
  uploadId: number;
  outcome: UploadOutcome;
  message: string;
  incident?: IncidentSummaryView | null;
  warnings: string[];
  indexed?: boolean | null;
  fts5Enabled?: boolean | null;
  searchEngine?: string | null;
}

export interface IncidentImportSummary {
  sourceDirectory: string;
  missingDirectory: boolean;
  filesDiscovered: number;
  successfullyImported: number;
  alreadyImported: number;
  duplicateFiles: number;
  validationFailures: number;
  failedImports: number;
  details: string[];
}

export interface IncidentReindexSummary {
  totalIncidents: number;
  reindexed: number;
  fts5Enabled: boolean;
  searchEngine: string;
  databasePath: string;
}

export interface IncidentSyncSummary {
  scenariosScanned: number;
  imported: number;
  updated: number;
  alreadyInSync: number;
  failed: number;
  details: string[];
}

export interface LearnerCompatibilityResponse {
  incidentId: string;
  sourceFormat: string;
  incidentStatus: string;
  compatible: boolean;
  syncedToDebugSim: boolean;
  debugSimStatus?: string | null;
  diagnostics: string[];
}

export interface PublishToDebugSimResponse {
  synced: boolean;
  incidentId: string;
  status: string;
  message: string;
}

export interface MetadataUpdateRequest {
  title?: string;
  technology?: string;
  category?: string;
  difficulty?: string;
  severity?: string;
  description?: string;
  tags?: string[];
  changeNote?: string;
}

export interface DeveloperConversationRecord {
  id: string;
  developerUserId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentReference {
  incidentId: string;
  title: string;
  technology: string;
  technologyLabel?: string | null;
  relevanceExplanation?: string | null;
  confidenceLabel?: string | null;
  primaryMatch?: boolean;
  relevantSection?: string | null;
  relevantSymptomOrError?: string | null;
  rootCause?: string | null;
  resolution?: string | null;
  relevanceScore?: number;
}

export interface RootCauseItem {
  description: string;
  basis: 'DOCUMENTED' | 'INFERRED' | string;
  sourceIncidentId?: string | null;
  sourceIncidentTitle?: string | null;
}

export interface MentorResolutionItem {
  description: string;
  sourceIncidentId?: string | null;
  sourceIncidentTitle?: string | null;
}

export interface MentorDetailItem {
  label: string;
  value: string;
  sourceIncidentId?: string | null;
  sourceIncidentTitle?: string | null;
}

export interface MentorAnswer {
  shortAnswer?: string | null;
  problemUnderstanding?: string | null;
  relevantIncidents: IncidentReference[];
  additionalIncidents?: IncidentReference[];
  rootCauseItems?: RootCauseItem[];
  investigationSteps?: string[];
  resolutionItems?: MentorResolutionItem[];
  additionalTechnicalDetails?: MentorDetailItem[];
  possibleRootCauses: string[];
  supportingEvidence: string[];
  recommendedInvestigationSteps: string[];
  documentedResolutions: string[];
  relatedTechnicalConcepts: string[];
  confidenceLevel?: string | null;
  limitations: string[];
  formattedSummary?: string | null;
}

export interface DeveloperConversationMessageRecord {
  id: string;
  conversationId: string;
  senderType: ConversationSenderType;
  content: string;
  incidentReferences: IncidentReference[];
  metadata?: {
    answer?: MentorAnswer;
    expandedConcepts?: string[];
    followUpContextUsed?: boolean;
    [key: string]: unknown;
  };
  createdAt: string;
}

export interface AskMentorRequest {
  question: string;
  conversationId?: string | null;
  technology?: string | null;
  category?: string | null;
  difficulty?: string | null;
}

export interface AskMentorResponse {
  conversationId: string;
  messageId: string;
  answer: MentorAnswer;
  expandedConcepts: string[];
  followUpContextUsed: boolean;
}

export interface ConversationDetailResponse {
  conversation: DeveloperConversationRecord;
  messages: DeveloperConversationMessageRecord[];
  totalMessages: number;
}

export interface PagedMessagesResponse {
  conversationId: string;
  page: number;
  size: number;
  totalMessages: number;
  messages: DeveloperConversationMessageRecord[];
}

export interface DeveloperDashboardResponse {
  publishedIncidentCount: number;
  incidentsByTechnology: Record<string, number>;
  conversationCount: number;
  recentConversations: DeveloperConversationRecord[];
  recentIncidents: SearchResultItem[];
  searchEngine: string;
}

// ---------------------------------------------------------------------------
// Learner Shared Knowledge & Guided Mentor (Anti-Spoiler Projections)
// ---------------------------------------------------------------------------

export type LearnerSenderType = 'LEARNER' | 'MENTOR';

export interface LearnerSearchResultItem {
  incidentId: string;
  title: string;
  technology: string;
  category?: string | null;
  difficulty?: string | null;
  tags: string[];
  matchedAreas: string[];
  relevanceScore: number;
  snippet: string;
  hasDebugSimScenario: boolean;
  debugSimScenarioId?: string | null;
}

export interface LearnerSearchResponse {
  query: string;
  searchEngine: string;
  page: number;
  size: number;
  totalHits: number;
  expandedConcepts: string[];
  results: LearnerSearchResultItem[];
}

export interface LearnerIncidentView {
  id: string;
  title: string;
  technology: string;
  category?: string | null;
  difficulty?: string | null;
  severity?: string | null;
  description: string;
  scenarioSummary: string;
  symptoms: string[];
  expectedBehavior?: string | null;
  actualBehavior?: string | null;
  errorMessages: string[];
  exceptionNames: string[];
  guidedInvestigationSteps: string[];
  revealedHints: string[];
  totalHintCount: number;
  technicalConcepts: string[];
  tags: string[];
  hasDebugSimScenario: boolean;
  debugSimScenarioId?: string | null;
  publishedAt?: string | null;
  updatedAt: string;
}

export interface LearnerHintResponse {
  incidentId: string;
  hintLevel: number;
  totalHintCount: number;
  hintText: string;
  source: string;
}

export interface LearnerConceptExplanation {
  title: string;
  category: string;
  explanation: string;
  verificationGuidance: string;
}

export interface LearnerIncidentReference {
  incidentId: string;
  title: string;
  technology: string;
  category?: string | null;
  difficulty?: string | null;
  hasDebugSimScenario: boolean;
  debugSimScenarioId?: string | null;
}

export interface LearnerMentorAnswer {
  guidanceSummary: string;
  spoilerGuardTriggered: boolean;
  relevantSymptoms: string[];
  relevantErrors: string[];
  conceptsToReview: LearnerConceptExplanation[];
  investigationPrompts: string[];
  hint?: string | null;
  hintLevel: number;
  totalHintCount: number;
  referencedIncidents: LearnerIncidentReference[];
  limitations: string[];
  formattedSummary: string;
}

export interface AskLearnerMentorRequest {
  question: string;
  conversationId?: string | null;
  technology?: string | null;
  category?: string | null;
  difficulty?: string | null;
  hintLevel?: number | null;
  requestHint?: boolean;
}

export interface AskLearnerMentorResponse {
  conversationId: string;
  messageId: string;
  answer: LearnerMentorAnswer;
  expandedConcepts: string[];
  followUpContextUsed: boolean;
}

export interface LearnerConversationRecord {
  id: string;
  learnerUserId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearnerConversationMessageRecord {
  id: string;
  conversationId: string;
  senderType: LearnerSenderType;
  content: string;
  incidentReferences: LearnerIncidentReference[];
  metadata?: {
    answer?: LearnerMentorAnswer;
    spoilerGuardTriggered?: boolean;
    hintLevel?: number;
    totalHintCount?: number;
    [key: string]: unknown;
  };
  createdAt: string;
}

export interface LearnerConversationDetailResponse {
  conversation: LearnerConversationRecord;
  messages: LearnerConversationMessageRecord[];
  totalMessages: number;
}
