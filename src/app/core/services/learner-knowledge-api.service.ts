import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  AskLearnerMentorRequest,
  AskLearnerMentorResponse,
  IncidentSearchParams,
  LearnerConversationDetailResponse,
  LearnerConversationRecord,
  LearnerHintResponse,
  LearnerIncidentView,
  LearnerSearchResponse,
} from '../models/incident-platform.models';

@Injectable({ providedIn: 'root' })
export class LearnerKnowledgeApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoints = API_CONFIG.endpoints.learner;

  listPublishedIncidents(filters?: Omit<IncidentSearchParams, 'q'>): Observable<LearnerSearchResponse> {
    return this.http.get<LearnerSearchResponse>(this.endpoints.incidents, {
      params: this.buildSearchParams(filters),
    });
  }

  searchPublishedIncidents(filters?: IncidentSearchParams): Observable<LearnerSearchResponse> {
    return this.http.get<LearnerSearchResponse>(this.endpoints.incidentsSearch, {
      params: this.buildSearchParams(filters),
    });
  }

  getPublishedIncident(incidentId: string, hintLevel = 0): Observable<LearnerIncidentView> {
    const params = new HttpParams().set('hintLevel', hintLevel);
    return this.http.get<LearnerIncidentView>(
      `${this.endpoints.incidents}/${encodeURIComponent(incidentId)}`,
      { params },
    );
  }

  requestHint(incidentId: string, currentHintLevel: number): Observable<LearnerHintResponse> {
    return this.http.post<LearnerHintResponse>(
      `${this.endpoints.incidents}/${encodeURIComponent(incidentId)}/hint`,
      { currentHintLevel },
    );
  }

  askMentor(request: AskLearnerMentorRequest): Observable<AskLearnerMentorResponse> {
    return this.http.post<AskLearnerMentorResponse>(this.endpoints.mentorAsk, request);
  }

  listConversations(): Observable<LearnerConversationRecord[]> {
    return this.http.get<LearnerConversationRecord[]>(this.endpoints.conversations);
  }

  createConversation(title?: string): Observable<LearnerConversationRecord> {
    return this.http.post<LearnerConversationRecord>(
      this.endpoints.conversations,
      title ? { title } : {},
    );
  }

  getConversation(conversationId: string): Observable<LearnerConversationDetailResponse> {
    return this.http.get<LearnerConversationDetailResponse>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}`,
    );
  }

  deleteConversation(conversationId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}`,
    );
  }

  private buildSearchParams(filters?: IncidentSearchParams): HttpParams {
    let params = new HttpParams();
    if (!filters) return params;
    if (filters.q && filters.q.trim()) params = params.set('q', filters.q.trim());
    if (filters.technology && filters.technology.trim()) {
      params = params.set('technology', filters.technology.trim());
    }
    if (filters.category && filters.category.trim()) {
      params = params.set('category', filters.category.trim());
    }
    if (filters.difficulty && filters.difficulty.trim()) {
      params = params.set('difficulty', filters.difficulty.trim());
    }
    if (filters.sortBy) params = params.set('sortBy', filters.sortBy);
    if (typeof filters.page === 'number') params = params.set('page', filters.page);
    if (typeof filters.size === 'number') params = params.set('size', filters.size);
    return params;
  }
}
