import { Component, computed, input } from '@angular/core';
import { BatchStatus } from '../../core/models/xml-knowledge.models';
import { BadgeTone, StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-batch-status-badge',
  imports: [StatusBadgeComponent],
  template: `
    <app-status-badge [label]="status()" [tone]="tone()" [dot]="true"></app-status-badge>
  `,
})
export class BatchStatusBadgeComponent {
  readonly status = input.required<BatchStatus>();

  protected readonly tone = computed<BadgeTone>(() => {
    switch (this.status()) {
      case 'COMPLETED':
        return 'success';
      case 'READY':
        return 'primary';
      case 'UPLOADED':
        return 'neutral';
      case 'VALIDATING':
      case 'PROCESSING':
        return 'info';
      case 'VALIDATION_FAILED':
      case 'FAILED':
        return 'danger';
      default:
        return 'neutral';
    }
  });
}
