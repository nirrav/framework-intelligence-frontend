import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateTrackResponse,
  ImportResult,
  LearnerSession,
  PublicationStatus,
  ScenarioRecord,
  TrainerCourseEntry,
  ValidationResult,
} from '../models/debugsim.models';

@Injectable({ providedIn: 'root' })
export class DebugSimTrainerApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/trainer';

  getCourses(): Observable<TrainerCourseEntry[]> {
    return this.http.get<TrainerCourseEntry[]>(`${this.base}/courses`);
  }

  createTrack(payload: {
    name: string;
    shortDescription?: string;
    starterScenarioTitle?: string;
  }): Observable<CreateTrackResponse> {
    return this.http.post<CreateTrackResponse>(`${this.base}/tracks`, payload);
  }

  deleteTrack(trackId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/tracks/${encodeURIComponent(trackId)}`);
  }

  validateImport(payload: {
    jsonText: string;
    manualTechnology?: string | null;
    publishImported?: boolean;
  }): Observable<ValidationResult> {
    return this.http.post<ValidationResult>(`${this.base}/import/validate`, {
      jsonText: payload.jsonText,
      manualTechnology: payload.manualTechnology || null,
      publishImported: payload.publishImported ?? true,
    });
  }

  importJson(payload: {
    jsonText: string;
    manualTechnology?: string | null;
    publishImported?: boolean;
  }): Observable<ImportResult> {
    return this.http.post<ImportResult>(`${this.base}/import`, {
      jsonText: payload.jsonText,
      manualTechnology: payload.manualTechnology || null,
      publishImported: payload.publishImported ?? true,
    });
  }

  undoImport(importId: number): Observable<{ reverted: boolean; importId: number; kind: string }> {
    return this.http.post<{ reverted: boolean; importId: number; kind: string }>(
      `${this.base}/import/${importId}/undo`,
      {},
    );
  }

  getTemplate(technology: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(
      `${this.base}/templates/${encodeURIComponent(technology)}`,
    );
  }

  createBlankScenario(
    courseId: string,
    payload?: { id?: string; title?: string },
  ): Observable<ScenarioRecord> {
    return this.http.post<ScenarioRecord>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/scenarios`,
      payload ?? {},
    );
  }

  updateScenario(
    courseId: string,
    scenarioId: string,
    payload: Record<string, unknown>,
  ): Observable<ScenarioRecord> {
    return this.http.put<ScenarioRecord>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/scenarios/${encodeURIComponent(scenarioId)}`,
      payload,
    );
  }

  updateScenarioStatus(
    courseId: string,
    scenarioId: string,
    status: PublicationStatus,
  ): Observable<ScenarioRecord> {
    return this.http.patch<ScenarioRecord>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/scenarios/${encodeURIComponent(scenarioId)}/status`,
      { status },
    );
  }

  duplicateScenario(courseId: string, scenarioId: string): Observable<ScenarioRecord> {
    return this.http.post<ScenarioRecord>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/scenarios/${encodeURIComponent(scenarioId)}/duplicate`,
      {},
    );
  }

  deleteScenario(courseId: string, scenarioId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/scenarios/${encodeURIComponent(scenarioId)}`,
    );
  }

  exportCourse(courseId: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/export`,
    );
  }

  exportScenario(scenarioId: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(
      `${this.base}/scenarios/${encodeURIComponent(scenarioId)}/export`,
    );
  }

  resetCourse(
    courseId: string,
  ): Observable<{ reset: boolean; courseId: string; removedCustomScenarios: number }> {
    return this.http.post<{ reset: boolean; courseId: string; removedCustomScenarios: number }>(
      `${this.base}/courses/${encodeURIComponent(courseId)}/reset`,
      {},
    );
  }

  createPreviewSession(scenarioId: string): Observable<LearnerSession> {
    return this.http.post<LearnerSession>(
      `${this.base}/scenarios/${encodeURIComponent(scenarioId)}/preview-session`,
      {},
    );
  }
}
