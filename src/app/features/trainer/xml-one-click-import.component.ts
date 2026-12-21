import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, forkJoin, interval, of, switchMap } from 'rxjs';
import {
  BatchStatus,
  ImportBatchDiagnostic,
  OneClickImportResponse,
  isTerminalBatchStatus,
} from '../../core/models/xml-knowledge.models';
import { KnowledgeBaseService } from '../../core/services/knowledge-base.service';
import { NotificationService } from '../../core/services/notification.service';
import { XmlKnowledgeBatchService } from '../../core/services/xml-knowledge-batch.service';
import {
  describeApiError,
  formatDateTime,
  formatFileSize,
  isXmlFile,
} from '../../core/utils/format.util';
import { BatchStatusBadgeComponent } from '../../shared/components/batch-status-badge.component';
import { DiagnosticsTableComponent } from '../../shared/components/diagnostics-table.component';

type StageState = 'pending' | 'active' | 'done' | 'failed';
type ImportViewState = 'idle' | 'processing' | 'completed' | 'validation_failed' | 'failed';

interface ImportStage {
  index: number;
  label: string;
  state: StageState;
}

const STAGE_LABELS: readonly string[] = [
  'Uploading XML',
  'Validating XML',
  'Processing knowledge records',
  'Saving knowledge into database',
  'Activating knowledge-base version',
  'Import completed',
];

@Component({
  selector: 'app-xml-one-click-import',
  imports: [RouterLink, BatchStatusBadgeComponent, DiagnosticsTableComponent],
  templateUrl: './xml-one-click-import.component.html',
  styleUrl: './xml-one-click-import.component.scss',
})
export class XmlOneClickImportComponent {
  private readonly batchService = inject(XmlKnowledgeBatchService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly importFinished = output<OneClickImportResponse | null>();
  readonly viewKnowledgeBase = output<string>();

  private pollingSub: Subscription | null = null;

  protected readonly isDragging = signal(false);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly selectionError = signal<string | null>(null);

  protected readonly viewState = signal<ImportViewState>('idle');
  protected readonly importing = signal(false);
  protected readonly polling = signal(false);
  protected readonly currentStatus = signal<BatchStatus | null>(null);
  protected readonly result = signal<OneClickImportResponse | null>(null);
  protected readonly diagnostics = signal<ImportBatchDiagnostic[]>([]);
  protected readonly completedAt = signal<string | null>(null);
  protected readonly knowledgeBaseName = signal<string | null>(null);
  protected readonly processingError = signal<string | null>(null);
  protected readonly retryAllowed = signal(false);

  protected readonly stages = computed<ImportStage[]>(() => {
    const view = this.viewState();
    const status = this.currentStatus();

    let states: StageState[] = ['pending', 'pending', 'pending', 'pending', 'pending', 'pending'];

    if (view === 'processing') {
      if (!status) {
        states = ['active', 'pending', 'pending', 'pending', 'pending', 'pending'];
      } else if (status === 'UPLOADED' || status === 'VALIDATING') {
        states = ['done', 'active', 'pending', 'pending', 'pending', 'pending'];
      } else if (status === 'READY') {
        states = ['done', 'done', 'active', 'pending', 'pending', 'pending'];
      } else if (status === 'PROCESSING') {
        states = ['done', 'done', 'active', 'active', 'active', 'pending'];
      }
    } else if (view === 'completed') {
      states = ['done', 'done', 'done', 'done', 'done', 'done'];
    } else if (view === 'validation_failed') {
      states = ['done', 'failed', 'pending', 'pending', 'pending', 'pending'];
    } else if (view === 'failed') {
      if (status === 'FAILED') {
        states = ['done', 'done', 'failed', 'failed', 'pending', 'pending'];
      } else {
        states = ['failed', 'pending', 'pending', 'pending', 'pending', 'pending'];
      }
    }

    return STAGE_LABELS.map((label, idx) => ({
      index: idx + 1,
      label,
      state: states[idx],
    }));
  });

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopPolling());
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.acceptFile(file);
    }
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.acceptFile(file);
    }
    input.value = '';
  }

  private acceptFile(file: File): void {
    if (!isXmlFile(file)) {
      this.selectedFile.set(null);
      this.selectionError.set(
        `Unsupported file "${file.name}". Please select a valid .xml knowledge-base file.`,
      );
      return;
    }
    this.selectionError.set(null);
    this.selectedFile.set(file);
  }

  protected clearSelectedFile(): void {
    if (this.importing()) return;
    this.selectedFile.set(null);
    this.selectionError.set(null);
  }

  protected startImport(): void {
    const file = this.selectedFile();
    if (!file || this.importing() || this.polling()) {
      return;
    }

    this.stopPolling();
    this.importing.set(true);
    this.selectionError.set(null);
    this.processingError.set(null);
    this.retryAllowed.set(false);
    this.result.set(null);
    this.diagnostics.set([]);
    this.completedAt.set(null);
    this.knowledgeBaseName.set(null);
    this.currentStatus.set(null);
    this.viewState.set('processing');

    this.batchService.importXmlOneClick(file).subscribe({
      next: (response) => {
        this.importing.set(false);
        this.applyResponse(response);
      },
      error: (err: unknown) => {
        this.importing.set(false);
        this.currentStatus.set(null);
        this.processingError.set(describeApiError(err, 'Failed to upload and import XML file.'));
        this.viewState.set('failed');

        const statusCode =
          err && typeof err === 'object' && 'status' in err
            ? Number((err as { status: unknown }).status)
            : NaN;
        this.retryAllowed.set(statusCode === 0 || statusCode >= 500);
      },
    });
  }

  private applyResponse(response: OneClickImportResponse): void {
    this.result.set(response);
    this.diagnostics.set(response.diagnostics ?? []);
    this.currentStatus.set(response.status);

    if (!isTerminalBatchStatus(response.status)) {
      this.viewState.set('processing');
      this.startPolling(response.batchId);
      return;
    }

    this.stopPolling();
    if (response.status === 'COMPLETED') {
      this.viewState.set('completed');
      this.loadCompletionDetails(response);
      this.importFinished.emit(response);
      if (response.duplicate) {
        this.notifications.info(
          'Already imported',
          `Identical XML is already imported as v${response.resultingVersion ?? '?'}.`,
        );
      } else {
        this.notifications.success(
          'Import completed',
          response.resultingVersion
            ? `Knowledge base updated to v${response.resultingVersion}.`
            : 'XML knowledge base imported successfully.',
        );
      }
      return;
    }

    if (response.status === 'VALIDATION_FAILED') {
      this.viewState.set('validation_failed');
      this.importFinished.emit(response);
      return;
    }

    this.processingError.set(
      response.validationSummary ||
        'Import failed during processing. Existing active knowledge-base version was preserved.',
    );
    this.retryAllowed.set(false);
    this.viewState.set('failed');
    this.importFinished.emit(response);
  }

  private loadCompletionDetails(response: OneClickImportResponse): void {
    forkJoin({
      batch: this.batchService.getBatch(response.batchId).pipe(catchError(() => of(null))),
      kbs: this.kbService.listAll().pipe(catchError(() => of([]))),
    }).subscribe(({ batch, kbs }) => {
      if (batch?.completedAt) {
        this.completedAt.set(batch.completedAt);
      }
      const match = response.knowledgeBaseId
        ? kbs.find((kb) => kb.id === response.knowledgeBaseId)
        : undefined;
      if (match?.name) {
        this.knowledgeBaseName.set(match.name);
      }
    });
  }

  private startPolling(batchId: string): void {
    this.stopPolling();
    this.polling.set(true);
    this.pollingSub = interval(3000)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(() =>
          forkJoin({
            batch: this.batchService.getBatch(batchId),
            diagnostics: this.batchService.getDiagnostics(batchId).pipe(catchError(() => of([]))),
          }),
        ),
      )
      .subscribe({
        next: ({ batch, diagnostics }) => {
          const updated: OneClickImportResponse = {
            batchId: batch.id,
            knowledgeBaseId: batch.knowledgeBaseId,
            sourceFilename: batch.sourceFilename,
            status: batch.status,
            validationSummary: batch.summaryMessage,
            recordsDiscovered: batch.recordsDiscovered,
            recordsImported: batch.recordsImported,
            recordsSkipped: batch.recordsSkipped,
            errorCount: batch.errorCount,
            warningCount: batch.warningCount,
            resultingVersion: batch.resultingVersion,
            duplicate: false,
            diagnostics,
          };
          this.completedAt.set(batch.completedAt ?? null);
          this.applyResponse(updated);
        },
        error: (err: unknown) => {
          this.stopPolling();
          this.processingError.set(
            describeApiError(err, 'Lost connection while checking import status.'),
          );
          this.retryAllowed.set(false);
          this.viewState.set('failed');
        },
      });
  }

  private stopPolling(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
    this.polling.set(false);
  }

  protected onViewKnowledgeBase(): void {
    const kbId = this.result()?.knowledgeBaseId;
    if (kbId) {
      this.viewKnowledgeBase.emit(kbId);
    }
  }

  protected reset(): void {
    this.stopPolling();
    this.selectedFile.set(null);
    this.selectionError.set(null);
    this.processingError.set(null);
    this.retryAllowed.set(false);
    this.result.set(null);
    this.diagnostics.set([]);
    this.completedAt.set(null);
    this.knowledgeBaseName.set(null);
    this.currentStatus.set(null);
    this.viewState.set('idle');
  }
}
