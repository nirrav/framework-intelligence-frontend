import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  AddFactRequest,
  FactStatus,
  InvestigationFact,
  UpdateFactRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class FactService {
  private readonly http = inject(HttpClient);

  private factsUrl(investigationId: string): string {
    return `${API_CONFIG.endpoints.investigations}/${encodeURIComponent(investigationId)}/facts`;
  }

  list(
    investigationId: string,
    filters?: { status?: FactStatus; name?: string },
  ): Observable<InvestigationFact[]> {
    let params = new HttpParams();
    if (filters?.status) {
      params = params.set('status', filters.status);
    }
    if (filters?.name) {
      params = params.set('name', filters.name);
    }
    return this.http.get<InvestigationFact[]>(this.factsUrl(investigationId), { params });
  }

  getById(investigationId: string, factId: string): Observable<InvestigationFact> {
    return this.http.get<InvestigationFact>(
      `${this.factsUrl(investigationId)}/${encodeURIComponent(factId)}`,
    );
  }

  add(investigationId: string, payload: AddFactRequest): Observable<InvestigationFact> {
    return this.http.post<InvestigationFact>(this.factsUrl(investigationId), payload);
  }

  update(
    investigationId: string,
    factId: string,
    payload: UpdateFactRequest,
  ): Observable<InvestigationFact> {
    return this.http.put<InvestigationFact>(
      `${this.factsUrl(investigationId)}/${encodeURIComponent(factId)}`,
      payload,
    );
  }

  changeStatus(
    investigationId: string,
    factId: string,
    status: FactStatus,
  ): Observable<InvestigationFact> {
    return this.http.patch<InvestigationFact>(
      `${this.factsUrl(investigationId)}/${encodeURIComponent(factId)}/status`,
      { status },
    );
  }

  delete(investigationId: string, factId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.factsUrl(investigationId)}/${encodeURIComponent(factId)}`,
    );
  }
}
