import { Component, input } from '@angular/core';
import { DerivationNode } from '../../core/models/api.models';
import { formatFactValue } from '../../core/utils/format.util';
import { StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-derivation-node',
  imports: [StatusBadgeComponent],
  template: `
    <div class="node-card">
      <div class="node-head">
        <span class="step-tag">Step {{ node().stepNumber }}</span>
        <span class="font-semibold">{{ node().factName }}</span>
        <span class="code-chip">= {{ formatFactValue(node().factValue) }}</span>
        @if (node().conclusionCode) {
          <app-status-badge [label]="node().conclusionCode!" tone="primary"></app-status-badge>
        }
        @if (!node().linkComplete) {
          <app-status-badge label="Incomplete link" tone="warning"></app-status-badge>
        }
      </div>

      @if (node().ruleName || node().ruleId) {
        <div class="node-meta">
          Produced by: <strong>{{ node().ruleName || node().ruleId }}</strong>
          @if (node().ruleId) {
            <span class="mono text-muted"> ({{ node().ruleId }})</span>
          }
        </div>
      }

      @if (node().missingLinkReason) {
        <div class="node-warning">{{ node().missingLinkReason }}</div>
      }

      @if (node().inputs.length > 0) {
        <div class="node-inputs">
          <div class="inputs-label">Supporting inputs:</div>
          <ul>
            @for (inp of node().inputs; track inp.evidenceId) {
              <li>
                <span class="mono">{{ inp.factName }}</span> =
                <span class="code-chip">{{ formatFactValue(inp.value) }}</span>
                <app-status-badge
                  [label]="inp.kind"
                  [tone]="inp.kind === 'CONFIRMED' ? 'success' : inp.kind === 'MISSING' ? 'danger' : inp.kind === 'DERIVED' ? 'info' : 'neutral'"
                ></app-status-badge>
                @if (!inp.verified) {
                  <app-status-badge label="Unverified" tone="warning"></app-status-badge>
                }
              </li>
            }
          </ul>
        </div>
      }

      @if (node().upstreamDerivations.length > 0) {
        <div class="upstream">
          @for (up of node().upstreamDerivations; track up.stepNumber + '-' + up.factName) {
            <app-derivation-node [node]="up"></app-derivation-node>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .node-card {
      border: 1px solid var(--fie-border);
      border-left: 3px solid var(--fie-primary);
      border-radius: var(--fie-radius);
      padding: 12px 14px;
      background: var(--fie-surface);
    }

    .node-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .step-tag {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 7px;
      border-radius: 4px;
      background: var(--fie-primary-soft);
      color: var(--fie-primary);
    }

    .node-meta {
      margin-top: 6px;
      font-size: 12.5px;
      color: var(--fie-text-secondary);
    }

    .node-warning {
      margin-top: 6px;
      font-size: 12.5px;
      color: var(--fie-warning-text);
    }

    .node-inputs {
      margin-top: 8px;
      font-size: 12.5px;
    }

    .inputs-label {
      color: var(--fie-text-muted);
      font-weight: 500;
      margin-bottom: 4px;
    }

    .node-inputs ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .node-inputs li {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .upstream {
      margin-top: 10px;
      padding-left: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
  `,
})
export class DerivationNodeComponent {
  readonly node = input.required<DerivationNode>();
  protected readonly formatFactValue = formatFactValue;
}
