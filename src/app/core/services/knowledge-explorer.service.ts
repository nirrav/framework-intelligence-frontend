import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  BaseSectionRecord,
  DatabaseRelationship,
  DatabaseRule,
  KnowledgeScopeFilter,
  KnowledgeSectionName,
} from '../models/xml-knowledge.models';

@Injectable({ providedIn: 'root' })
export class KnowledgeExplorerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.endpoints.knowledgeBases;

  getSectionRecords<T = BaseSectionRecord>(
    knowledgeBaseId: string,
    version: number,
    section: KnowledgeSectionName,
    filter?: KnowledgeScopeFilter,
  ): Observable<T[]> {
    const params = this.buildScopeParams(filter);
    return this.http.get<T[]>(
      `${this.baseUrl}/${encodeURIComponent(knowledgeBaseId)}/versions/${version}/sections/${encodeURIComponent(section)}`,
      { params },
    );
  }

  getRelationships(
    knowledgeBaseId: string,
    version: number,
    filter?: KnowledgeScopeFilter,
  ): Observable<DatabaseRelationship[]> {
    const params = this.buildScopeParams(filter);
    return this.http.get<DatabaseRelationship[]>(
      `${this.baseUrl}/${encodeURIComponent(knowledgeBaseId)}/versions/${version}/relationships`,
      { params },
    );
  }

  getRules(
    knowledgeBaseId: string,
    version: number,
    filter?: KnowledgeScopeFilter,
    enabledOnly = false,
  ): Observable<DatabaseRule[]> {
    let params = this.buildScopeParams(filter);
    if (enabledOnly) {
      params = params.set('enabledOnly', 'true');
    }
    return this.http.get<DatabaseRule[]>(
      `${this.baseUrl}/${encodeURIComponent(knowledgeBaseId)}/versions/${version}/rules`,
      { params },
    );
  }

  private buildScopeParams(filter?: KnowledgeScopeFilter): HttpParams {
    let params = new HttpParams();
    if (!filter) {
      return params;
    }
    if (filter.company?.trim()) {
      params = params.set('company', filter.company.trim());
    }
    if (filter.configVersion?.trim()) {
      params = params.set('configVersion', filter.configVersion.trim());
    }
    if (filter.context?.trim()) {
      params = params.set('context', filter.context.trim());
    }
    return params;
  }
}
