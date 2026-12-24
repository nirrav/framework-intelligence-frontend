import { Component, inject } from '@angular/core';
import { DebugSimStateService } from '../../services/debugsim-state.service';

@Component({
  selector: 'app-ds-welcome-modal',
  template: `
    @if (state.welcomeOpen()) {
      <div
        class="ds-welcome-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ds-welcome-title"
      >
        <div class="ds-welcome-panel">
          <div class="ds-welcome-badge" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0d549b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </div>
          <h2 id="ds-welcome-title" class="ds-welcome-title">Welcome to DebugSim</h2>
          <p class="ds-welcome-sub">
            Think. Investigate. Debug. Resolve. Practice real-world production incident
            investigations with offline source code inspection, runtime logs, diagnostic clues,
            and an advisory investigation mentor.
          </p>
          <div class="ds-welcome-features">
            <div class="ds-welcome-chip">1. Inspect Code &amp; Logs</div>
            <div class="ds-welcome-chip">2. Unlock Hidden Evidence</div>
            <div class="ds-welcome-chip">3. Evaluate Hypotheses</div>
            <div class="ds-welcome-chip">4. Score Out of 100</div>
          </div>
          <div class="ds-welcome-actions">
            <button
              type="button"
              class="ds-btn ds-btn-primary ds-btn-lg"
              (click)="state.dismissWelcome(false)"
            >
              TAKE A QUICK TOUR
            </button>
            <button
              type="button"
              class="ds-btn ds-btn-secondary ds-btn-lg"
              (click)="state.dismissWelcome(true)"
            >
              SKIP FOR NOW
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .ds-welcome-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1100;
      background: rgba(15, 23, 42, 0.58);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .ds-welcome-panel {
      width: min(520px, 100%);
      background: #ffffff;
      border: 1px solid var(--ds-border-subtle, #e5e7eb);
      border-top: 5px solid #b0cb1f;
      border-radius: 14px;
      padding: 28px;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
      text-align: center;
    }

    .ds-welcome-badge {
      width: 52px;
      height: 52px;
      margin: 0 auto 14px;
      border-radius: 12px;
      background: #b0cb1f;
      display: grid;
      place-items: center;
    }

    .ds-welcome-title {
      font-size: 22px;
      font-weight: 700;
      color: #0d549b;
      margin: 0 0 8px;
    }

    .ds-welcome-sub {
      font-size: 13.5px;
      color: #374151;
      line-height: 1.55;
      margin: 0 0 18px;
    }

    .ds-welcome-features {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 22px;
    }

    .ds-welcome-chip {
      padding: 8px 10px;
      border-radius: 8px;
      background: #f5f6f8;
      border: 1px solid #e5e7eb;
      font-size: 12.5px;
      font-weight: 600;
      color: #111827;
    }

    .ds-welcome-actions {
      display: flex;
      gap: 10px;
      justify-content: center;
      flex-wrap: wrap;
    }
  `,
})
export class WelcomeModalComponent {
  protected readonly state = inject(DebugSimStateService);
}
