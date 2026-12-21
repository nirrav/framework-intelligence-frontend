import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  ExplanationDetailLevel,
  ExplanationResult,
  GenerateExplanationRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ExplanationService {
  private readonly http = inject(HttpClient);

  private explanationsUrl(investigationId: string, executionId: string): string {
    return `${API_CONFIG.endpoints.investigations}/${encodeURIComponent(investigationId)}/inferences/${encodeURIComponent(executionId)}/explanations`;
  }

  generate(
    investigationId: string,
    executionId: string,
    payload: GenerateExplanationRequest = {},
  ): Observable<ExplanationResult> {
    return this.http.post<ExplanationResult>(
      this.explanationsUrl(investigationId, executionId),
      payload,
    );
  }

  get(
    investigationId: string,
    executionId: string,
    options?: {
      detailLevel?: ExplanationDetailLevel;
      targetDerivedFactId?: string;
      targetConclusionCode?: string;
    },
  ): Observable<ExplanationResult> {
    let params = new HttpParams();
    if (options?.detailLevel) {
      params = params.set('detailLevel', options.detailLevel);
    }
    if (options?.targetDerivedFactId) {
      params = params.set('targetDerivedFactId', options.targetDerivedFactId);
    }
    if (options?.targetConclusionCode) {
      params = params.set('targetConclusionCode', options.targetConclusionCode);
    }
    return this.http.get<ExplanationResult>(this.explanationsUrl(investigationId, executionId), {
      params,
    });
  }
}
