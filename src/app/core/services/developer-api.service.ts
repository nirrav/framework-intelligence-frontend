import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  AskMentorRequest,
  AskMentorResponse,
  ConversationDetailResponse,
  DeveloperConversationRecord,
  DeveloperDashboardResponse,
  DeveloperIncidentDetailView,
  IncidentSearchParams,
  PagedMessagesResponse,
  SearchResponse,
  SearchResultItem,
} from '../models/incident-platform.models';

@Injectable({ providedIn: 'root' })
export class DeveloperApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoints = API_CONFIG.endpoints.developer;

  getDashboard(): Observable<DeveloperDashboardResponse> {
    return this.http.get<DeveloperDashboardResponse>(this.endpoints.dashboard);
  }

  askMentor(request: AskMentorRequest): Observable<AskMentorResponse> {
    return this.http.post<AskMentorResponse>(this.endpoints.mentorAsk, request);
  }

  listConversations(): Observable<DeveloperConversationRecord[]> {
    return this.http.get<DeveloperConversationRecord[]>(this.endpoints.conversations);
  }

  createConversation(title?: string): Observable<DeveloperConversationRecord> {
    return this.http.post<DeveloperConversationRecord>(
      this.endpoints.conversations,
      title ? { title } : {},
    );
  }

  getConversation(
    conversationId: string,
    page = 0,
    size = 50,
  ): Observable<ConversationDetailResponse> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ConversationDetailResponse>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}`,
      { params },
    );
  }

  getMessages(
    conversationId: string,
    page = 0,
    size = 25,
  ): Observable<PagedMessagesResponse> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedMessagesResponse>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}/messages`,
      { params },
    );
  }

  renameConversation(
    conversationId: string,
    title: string,
  ): Observable<DeveloperConversationRecord> {
    return this.http.patch<DeveloperConversationRecord>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}`,
      { title },
    );
  }

  deleteConversation(conversationId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.endpoints.conversations}/${encodeURIComponent(conversationId)}`,
    );
  }

  listIncidents(filters?: Omit<IncidentSearchParams, 'q'>): Observable<SearchResponse> {
    return this.http.get<SearchResponse>(this.endpoints.incidents, {
      params: this.buildSearchParams(filters),
    });
  }

  searchIncidents(filters?: IncidentSearchParams): Observable<SearchResponse> {
    return this.http.get<SearchResponse>(this.endpoints.incidentsSearch, {
      params: this.buildSearchParams(filters),
    });
  }

  getIncident(incidentId: string): Observable<DeveloperIncidentDetailView> {
    return this.http.get<DeveloperIncidentDetailView>(
      `${this.endpoints.incidents}/${encodeURIComponent(incidentId)}`,
    );
  }

  getRelatedIncidents(incidentId: string, limit = 5): Observable<SearchResultItem[]> {
    const params = new HttpParams().set('limit', limit);
    return this.http.get<SearchResultItem[]>(
      `${this.endpoints.incidents}/${encodeURIComponent(incidentId)}/related`,
      { params },
    );
  }

  private buildSearchParams(filters?: IncidentSearchParams): HttpParams {
    let params = new HttpParams();
    if (!filters) return params;
    if (filters.q && filters.q.trim()) {
      params = params.set('q', filters.q.trim());
    }
    if (filters.technology && filters.technology.trim()) {
      params = params.set('technology', filters.technology.trim());
    }
    if (filters.category && filters.category.trim()) {
      params = params.set('category', filters.category.trim());
    }
    if (filters.difficulty && filters.difficulty.trim()) {
      params = params.set('difficulty', filters.difficulty.trim());
    }
    if (filters.tags && filters.tags.length > 0) {
      for (const tag of filters.tags) {
        if (tag.trim()) {
          params = params.append('tags', tag.trim());
        }
      }
    }
    if (filters.sortBy) {
      params = params.set('sortBy', filters.sortBy);
    }
    if (typeof filters.page === 'number') {
      params = params.set('page', filters.page);
    }
    if (typeof filters.size === 'number') {
      params = params.set('size', filters.size);
    }
    return params;
  }
}
