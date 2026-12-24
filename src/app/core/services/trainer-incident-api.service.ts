import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  IncidentImportSummary,
  IncidentReindexSummary,
  IncidentSearchParams,
  IncidentSyncSummary,
  IncidentUploadRecord,
  IncidentUploadResponse,
  IncidentValidationReport,
  IncidentVersionRecord,
  LearnerCompatibilityResponse,
  MetadataUpdateRequest,
  PublishToDebugSimResponse,
  SearchResponse,
  TrainerIncidentDetailView,
} from '../models/incident-platform.models';

@Injectable({ providedIn: 'root' })
export class TrainerIncidentApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoints = API_CONFIG.endpoints.trainerIncidents;

  listIncidents(filters?: IncidentSearchParams): Observable<SearchResponse> {
    let params = new HttpParams();
    if (filters?.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    if (filters?.technology && filters.technology.trim()) {
      params = params.set('technology', filters.technology.trim());
    }
    if (filters?.category && filters.category.trim()) {
      params = params.set('category', filters.category.trim());
    }
    if (filters?.difficulty && filters.difficulty.trim()) {
      params = params.set('difficulty', filters.difficulty.trim());
    }
    if (filters?.tags && filters.tags.length > 0) {
      for (const tag of filters.tags) {
        if (tag.trim()) params = params.append('tags', tag.trim());
      }
    }
    if (filters?.sortBy) params = params.set('sortBy', filters.sortBy);
    if (typeof filters?.page === 'number') params = params.set('page', filters.page);
    if (typeof filters?.size === 'number') params = params.set('size', filters.size);
    return this.http.get<SearchResponse>(this.endpoints.base, { params });
  }

  validateJson(payload: {
    filename: string;
    jsonContent: string;
  }): Observable<IncidentValidationReport> {
    return this.http.post<IncidentValidationReport>(this.endpoints.validate, payload);
  }

  validateFile(file: File): Observable<IncidentValidationReport> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<IncidentValidationReport>(this.endpoints.validate, formData);
  }

  uploadJson(payload: {
    filename: string;
    jsonContent: string;
    allowUpdate?: boolean;
    changeNote?: string;
  }): Observable<IncidentUploadResponse> {
    return this.http.post<IncidentUploadResponse>(this.endpoints.upload, payload);
  }

  uploadFile(
    file: File,
    options?: { allowUpdate?: boolean; changeNote?: string },
  ): Observable<IncidentUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.allowUpdate) {
      formData.append('allowUpdate', 'true');
    }
    if (options?.changeNote && options.changeNote.trim()) {
      formData.append('changeNote', options.changeNote.trim());
    }
    return this.http.post<IncidentUploadResponse>(this.endpoints.upload, formData);
  }

  importConfiguration(publish = true): Observable<IncidentImportSummary> {
    const params = new HttpParams().set('publish', String(publish));
    return this.http.post<IncidentImportSummary>(this.endpoints.importConfiguration, {}, { params });
  }

  syncDebugSim(): Observable<IncidentSyncSummary> {
    return this.http.post<IncidentSyncSummary>(`${this.endpoints.base}/sync-debugsim`, {});
  }

  reindexSearch(): Observable<IncidentReindexSummary> {
    return this.http.post<IncidentReindexSummary>(`${this.endpoints.base}/reindex`, {});
  }

  getLearnerStatus(incidentId: string): Observable<LearnerCompatibilityResponse> {
    return this.http.get<LearnerCompatibilityResponse>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/learner-status`,
    );
  }

  publishToDebugSim(incidentId: string): Observable<PublishToDebugSimResponse> {
    return this.http.post<PublishToDebugSimResponse>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/publish-to-debugsim`,
      {},
    );
  }

  getUploadHistory(limit = 50): Observable<IncidentUploadRecord[]> {
    const params = new HttpParams().set('limit', limit);
    return this.http.get<IncidentUploadRecord[]>(this.endpoints.uploads, { params });
  }

  getDetail(incidentId: string): Observable<TrainerIncidentDetailView> {
    return this.http.get<TrainerIncidentDetailView>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}`,
    );
  }

  updateMetadata(
    incidentId: string,
    payload: MetadataUpdateRequest,
  ): Observable<TrainerIncidentDetailView> {
    return this.http.put<TrainerIncidentDetailView>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}`,
      payload,
    );
  }

  publish(incidentId: string): Observable<TrainerIncidentDetailView> {
    return this.http.post<TrainerIncidentDetailView>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/publish`,
      {},
    );
  }

  unpublish(incidentId: string): Observable<TrainerIncidentDetailView> {
    return this.http.post<TrainerIncidentDetailView>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/unpublish`,
      {},
    );
  }

  archive(incidentId: string): Observable<TrainerIncidentDetailView> {
    return this.http.post<TrainerIncidentDetailView>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/archive`,
      {},
    );
  }

  deleteIncident(incidentId: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoints.base}/${encodeURIComponent(incidentId)}`);
  }

  getVersions(incidentId: string): Observable<IncidentVersionRecord[]> {
    return this.http.get<IncidentVersionRecord[]>(
      `${this.endpoints.base}/${encodeURIComponent(incidentId)}/versions`,
    );
  }

  exportOriginal(incidentId: string): Observable<string> {
    return this.http.get(`${this.endpoints.base}/${encodeURIComponent(incidentId)}/export`, {
      responseType: 'text',
    });
  }
}
