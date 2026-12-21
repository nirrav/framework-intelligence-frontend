import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  CreateInvestigationRequest,
  Investigation,
  UpdateInvestigationRequest,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class InvestigationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.endpoints.investigations;

  listAll(): Observable<Investigation[]> {
    return this.http.get<Investigation[]>(this.baseUrl);
  }

  getById(investigationId: string): Observable<Investigation> {
    return this.http.get<Investigation>(`${this.baseUrl}/${encodeURIComponent(investigationId)}`);
  }

  create(payload: CreateInvestigationRequest): Observable<Investigation> {
    return this.http.post<Investigation>(this.baseUrl, payload);
  }

  update(investigationId: string, payload: UpdateInvestigationRequest): Observable<Investigation> {
    return this.http.put<Investigation>(
      `${this.baseUrl}/${encodeURIComponent(investigationId)}`,
      payload,
    );
  }

  complete(investigationId: string): Observable<Investigation> {
    return this.http.post<Investigation>(
      `${this.baseUrl}/${encodeURIComponent(investigationId)}/complete`,
      {},
    );
  }

  cancel(investigationId: string): Observable<Investigation> {
    return this.http.post<Investigation>(
      `${this.baseUrl}/${encodeURIComponent(investigationId)}/cancel`,
      {},
    );
  }

  delete(investigationId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(investigationId)}`);
  }
}
