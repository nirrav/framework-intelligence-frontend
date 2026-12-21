import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import { ExecuteInferenceRequest, InferenceExecutionResult } from '../models/api.models';

export interface StoredExecutionRef {
  executionId: string;
  startedAt: string;
  status: string;
  rulesMatched: number;
  factsDerived: number;
}

const STORAGE_PREFIX = 'fie.executions.';

@Injectable({ providedIn: 'root' })
export class InferenceService {
  private readonly http = inject(HttpClient);

  private inferencesUrl(investigationId: string): string {
    return `${API_CONFIG.endpoints.investigations}/${encodeURIComponent(investigationId)}/inferences`;
  }

  execute(
    investigationId: string,
    payload: ExecuteInferenceRequest = {},
  ): Observable<InferenceExecutionResult> {
    return this.http
      .post<InferenceExecutionResult>(this.inferencesUrl(investigationId), payload)
      .pipe(
        tap((result) => {
          this.rememberExecution(investigationId, result);
        }),
      );
  }

  getExecution(investigationId: string, executionId: string): Observable<InferenceExecutionResult> {
    return this.http.get<InferenceExecutionResult>(
      `${this.inferencesUrl(investigationId)}/${encodeURIComponent(executionId)}`,
    );
  }

  /**
   * The backend retains executions in memory without a list endpoint.
   * Keep recent execution IDs in sessionStorage so the user can inspect or explain them
   * across route changes during the same browser session.
   */
  getRecentExecutionRefs(investigationId: string): StoredExecutionRef[] {
    try {
      const raw = sessionStorage.getItem(STORAGE_PREFIX + investigationId);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredExecutionRef[]) : [];
    } catch {
      return [];
    }
  }

  private rememberExecution(investigationId: string, result: InferenceExecutionResult): void {
    try {
      const existing = this.getRecentExecutionRefs(investigationId).filter(
        (item) => item.executionId !== result.executionId,
      );
      const updated: StoredExecutionRef[] = [
        {
          executionId: result.executionId,
          startedAt: result.startedAt,
          status: result.status,
          rulesMatched: result.rulesMatched,
          factsDerived: result.factsDerived,
        },
        ...existing,
      ].slice(0, 10);
      sessionStorage.setItem(STORAGE_PREFIX + investigationId, JSON.stringify(updated));
    } catch {
      // sessionStorage unavailable; ignore silently.
    }
  }
}
