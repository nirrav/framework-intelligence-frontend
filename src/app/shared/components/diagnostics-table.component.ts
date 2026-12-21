import { Component, input } from '@angular/core';
import {
  ImportBatchDiagnostic,
  XmlDiagnosticSeverity,
} from '../../core/models/xml-knowledge.models';
import { BadgeTone, StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-diagnostics-table',
  imports: [StatusBadgeComponent],
  template: `
    @if (diagnostics().length === 0) {
      <p class="text-small text-muted">{{ emptyMessage() }}</p>
    } @else {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Severity</th>
              <th>Category</th>
              <th>Section</th>
              <th>Record ID</th>
              <th>Field</th>
              <th>Message</th>
            </tr>
          </thead>
          <tbody>
            @for (diag of diagnostics(); track diag.id || $index) {
              <tr
                [class.diag-error-row]="diag.severity === 'ERROR'"
                [class.diag-warning-row]="diag.severity === 'WARNING'"
                [class.diag-info-row]="diag.severity === 'INFO'"
              >
                <td>
                  <app-status-badge
                    [label]="diag.severity"
                    [tone]="severityTone(diag.severity)"
                  ></app-status-badge>
                </td>
                <td><span class="tag">{{ diag.category }}</span></td>
                <td class="mono text-small">{{ diag.section || '—' }}</td>
                <td class="mono text-small">{{ diag.recordId || '—' }}</td>
                <td class="mono text-small">{{ diag.field || '—' }}</td>
                <td class="diag-message">{{ diag.message }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .diag-error-row td {
      background: #fef2f2;
    }
    .diag-warning-row td {
      background: #fffbeb;
    }
    .diag-info-row td {
      background: #f0f9ff;
    }
    .diag-message {
      max-width: 460px;
      word-break: break-word;
    }
  `,
})
export class DiagnosticsTableComponent {
  readonly diagnostics = input.required<ImportBatchDiagnostic[]>();
  readonly emptyMessage = input<string>('No diagnostics reported.');

  protected severityTone(severity: XmlDiagnosticSeverity): BadgeTone {
    switch (severity) {
      case 'ERROR':
        return 'danger';
      case 'WARNING':
        return 'warning';
      case 'INFO':
        return 'info';
      default:
        return 'neutral';
    }
  }
}
