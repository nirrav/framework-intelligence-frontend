import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DifficultyLevel,
  EvaluateHypothesesResponse,
  EvaluationReport,
  LearnerSession,
  MentorActionType,
  MentorResponse,
  RootCauseSubmission,
  RunSimulationResponse,
  ScenarioBriefing,
  ScenarioSummary,
  SubmissionOptionsPayload,
  TechnologyId,
  TrackMetadata,
  UnlockEvidenceResponse,
  UserPreferences,
  WorkspacePayload,
} from '../models/debugsim.models';

@Injectable({ providedIn: 'root' })
export class DebugSimApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1';

  getTracks(): Observable<TrackMetadata[]> {
    return this.http.get<TrackMetadata[]>(`${this.base}/tracks`);
  }

  getScenarios(filters?: {
    technology?: TechnologyId | null;
    difficulty?: DifficultyLevel | null;
    search?: string | null;
  }): Observable<ScenarioSummary[]> {
    let params = new HttpParams();
    if (filters?.technology) {
      params = params.set('technology', filters.technology);
    }
    if (filters?.difficulty) {
      params = params.set('difficulty', filters.difficulty);
    }
    if (filters?.search && filters.search.trim()) {
      params = params.set('search', filters.search.trim());
    }
    return this.http.get<ScenarioSummary[]>(`${this.base}/scenarios`, { params });
  }

  getBriefing(scenarioId: string): Observable<ScenarioBriefing> {
    return this.http.get<ScenarioBriefing>(
      `${this.base}/scenarios/${encodeURIComponent(scenarioId)}/briefing`,
    );
  }

  getPreferences(): Observable<UserPreferences> {
    return this.http.get<UserPreferences>(`${this.base}/preferences`);
  }

  updatePreferences(patch: Partial<UserPreferences>): Observable<UserPreferences> {
    return this.http.put<UserPreferences>(`${this.base}/preferences`, patch);
  }

  getSessions(): Observable<LearnerSession[]> {
    return this.http.get<LearnerSession[]>(`${this.base}/sessions`);
  }

  startSession(scenarioId: string, preview = false): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/start`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  restartSession(scenarioId: string, preview = false): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/restart`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  heartbeat(scenarioId: string, elapsedSeconds: number, preview = false): Observable<void> {
    return this.http.patch<void>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/heartbeat`,
      { elapsedSeconds },
      { params: this.previewParams(preview) },
    );
  }

  getWorkspace(scenarioId: string, preview = false): Observable<WorkspacePayload> {
    return this.http.get<WorkspacePayload>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/workspace`,
      { params: this.previewParams(preview) },
    );
  }

  openFile(scenarioId: string, fileId: string, preview = false): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/files/${encodeURIComponent(fileId)}/open`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  filterLogs(scenarioId: string, detail: string, preview = false): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/logs/filter`,
      { detail },
      { params: this.previewParams(preview) },
    );
  }

  inspectEvidence(
    scenarioId: string,
    evidenceId: string,
    preview = false,
  ): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/evidence/${encodeURIComponent(evidenceId)}/inspect`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  unlockEvidence(
    scenarioId: string,
    evidenceId: string,
    preview = false,
  ): Observable<UnlockEvidenceResponse> {
    return this.http.post<UnlockEvidenceResponse>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/evidence/${encodeURIComponent(evidenceId)}/unlock`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  inspectTimeline(
    scenarioId: string,
    eventId: string,
    preview = false,
  ): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/timeline/${encodeURIComponent(eventId)}/inspect`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  evaluateHypotheses(
    scenarioId: string,
    payload: {
      selectedOptionIds: string[];
      priorityOptionId: string;
      selectedObservationIds: string[];
    },
    preview = false,
  ): Observable<EvaluateHypothesesResponse> {
    return this.http.post<EvaluateHypothesesResponse>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/hypotheses/evaluate`,
      payload,
      { params: this.previewParams(preview) },
    );
  }

  toggleObservation(
    scenarioId: string,
    observationId: string,
    preview = false,
  ): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/observations/${encodeURIComponent(observationId)}/toggle`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  runSimulation(
    scenarioId: string,
    ruleId: string,
    value: string,
    preview = false,
  ): Observable<RunSimulationResponse> {
    return this.http.post<RunSimulationResponse>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/simulations/${encodeURIComponent(ruleId)}/run`,
      { value },
      { params: this.previewParams(preview) },
    );
  }

  askMentor(
    scenarioId: string,
    actionType: MentorActionType,
    question?: string,
    preview = false,
  ): Observable<MentorResponse> {
    return this.http.post<MentorResponse>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/mentor`,
      { actionType, question: question ?? '' },
      { params: this.previewParams(preview) },
    );
  }

  resetMentorTopic(scenarioId: string, preview = false): Observable<{ activeTopicLabel: string }> {
    return this.http.post<{ activeTopicLabel: string }>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/mentor/reset-topic`,
      {},
      { params: this.previewParams(preview) },
    );
  }

  getSubmissionOptions(scenarioId: string, preview = false): Observable<SubmissionOptionsPayload> {
    return this.http.get<SubmissionOptionsPayload>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/submission-options`,
      { params: this.previewParams(preview) },
    );
  }

  submit(
    scenarioId: string,
    submission: RootCauseSubmission,
    preview = false,
  ): Observable<EvaluationReport> {
    return this.http.post<EvaluationReport>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/submit`,
      submission,
      { params: this.previewParams(preview) },
    );
  }

  getReport(scenarioId: string, preview = false): Observable<EvaluationReport> {
    return this.http.get<EvaluationReport>(
      `${this.base}/sessions/${encodeURIComponent(scenarioId)}/report`,
      { params: this.previewParams(preview) },
    );
  }

  resetAllSessions(): Observable<void> {
    return this.http.delete<void>(`${this.base}/sessions/reset-all`);
  }

  private previewParams(preview: boolean): HttpParams {
    return preview ? new HttpParams().set('preview', 'true') : new HttpParams();
  }
}
