import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';
import {
  BatchWithDiagnostics,
  ImportBatch,
  ImportBatchDiagnostic,
  OneClickImportResponse,
} from '../models/xml-knowledge.models';

@Injectable({ providedIn: 'root' })
export class XmlKnowledgeBatchService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_CONFIG.endpoints.knowledgeBatches;
  private readonly importUrl = API_CONFIG.endpoints.knowledgeBatchesImport;

  /**
   * One-click XML upload, validation, and database import using multipart/form-data (`file`).
   * Intentionally omits Content-Type so the browser generates the multipart boundary.
   */
  importXmlOneClick(file: File): Observable<OneClickImportResponse> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<OneClickImportResponse>(this.importUrl, formData);
  }

  /**
   * Uploads an XML knowledge-base file using multipart/form-data (`file` parameter).
   * Intentionally omits Content-Type so the browser generates the multipart boundary.
   */
  uploadXml(file: File): Observable<ImportBatch> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<ImportBatch>(this.baseUrl, formData);
  }

  validateBatch(batchId: string): Observable<BatchWithDiagnostics> {
    return this.http.post<BatchWithDiagnostics>(
      `${this.baseUrl}/${encodeURIComponent(batchId)}/validate`,
      {},
    );
  }

  runBatch(batchId: string): Observable<BatchWithDiagnostics> {
    return this.http.post<BatchWithDiagnostics>(
      `${this.baseUrl}/${encodeURIComponent(batchId)}/run`,
      {},
    );
  }

  listBatches(knowledgeBaseId?: string): Observable<ImportBatch[]> {
    let params = new HttpParams();
    if (knowledgeBaseId && knowledgeBaseId.trim()) {
      params = params.set('knowledgeBaseId', knowledgeBaseId.trim());
    }
    return this.http.get<ImportBatch[]>(this.baseUrl, { params });
  }

  getBatch(batchId: string): Observable<ImportBatch> {
    return this.http.get<ImportBatch>(`${this.baseUrl}/${encodeURIComponent(batchId)}`);
  }

  getDiagnostics(batchId: string): Observable<ImportBatchDiagnostic[]> {
    return this.http.get<ImportBatchDiagnostic[]>(
      `${this.baseUrl}/${encodeURIComponent(batchId)}/diagnostics`,
    );
  }
}
