import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  KnowledgeBaseDefinition,
  KnowledgeBaseSummary,
  KnowledgeBaseUploadRequest,
  KnowledgeBaseVersionInfo,
  KnowledgeBaseVersionRecord,
} from '../models/api.models';
import { KnowledgeBaseValidationResponse } from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class KnowledgeBaseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.endpoints.knowledgeBases;

  listAll(): Observable<KnowledgeBaseSummary[]> {
    return this.http.get<KnowledgeBaseSummary[]>(this.baseUrl);
  }

  getById(id: string): Observable<KnowledgeBaseDefinition> {
    return this.http.get<KnowledgeBaseDefinition>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  listVersions(id: string): Observable<KnowledgeBaseVersionInfo[]> {
    return this.http.get<KnowledgeBaseVersionInfo[]>(
      `${this.baseUrl}/${encodeURIComponent(id)}/versions`,
    );
  }

  getVersion(id: string, version: number): Observable<KnowledgeBaseVersionRecord> {
    return this.http.get<KnowledgeBaseVersionRecord>(
      `${this.baseUrl}/${encodeURIComponent(id)}/versions/${version}`,
    );
  }

  getActiveVersion(id: string): Observable<KnowledgeBaseVersionInfo> {
    return this.http.get<KnowledgeBaseVersionInfo>(
      `${this.baseUrl}/${encodeURIComponent(id)}/active-version`,
    );
  }

  register(payload: KnowledgeBaseUploadRequest): Observable<KnowledgeBaseVersionRecord> {
    return this.http.post<KnowledgeBaseVersionRecord>(this.baseUrl, payload);
  }

  validate(payload: KnowledgeBaseUploadRequest): Observable<KnowledgeBaseValidationResponse> {
    return this.http.post<KnowledgeBaseValidationResponse>(
      API_CONFIG.endpoints.validateKnowledgeBase,
      payload,
    );
  }

  publishNewVersion(
    id: string,
    payload: KnowledgeBaseUploadRequest,
  ): Observable<KnowledgeBaseVersionRecord> {
    return this.http.put<KnowledgeBaseVersionRecord>(
      `${this.baseUrl}/${encodeURIComponent(id)}`,
      payload,
    );
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  loadSampleYaml(): Observable<string> {
    return this.http.get(API_CONFIG.sampleKnowledgeBasePath, { responseType: 'text' });
  }
}
