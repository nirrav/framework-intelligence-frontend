import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { DebugSimStateService } from '../../services/debugsim-state.service';
import { DebugSimHeaderComponent } from './debugsim-header.component';
import { ProductTourOverlayComponent } from './product-tour-overlay.component';
import { WelcomeModalComponent } from './welcome-modal.component';

@Component({
  selector: 'app-debugsim-shell',
  imports: [
    RouterOutlet,
    DebugSimHeaderComponent,
    WelcomeModalComponent,
    ProductTourOverlayComponent,
  ],
  template: `
    <div class="ds-root" [attr.data-font-size]="state.fontSize()">
      <app-ds-header></app-ds-header>

      @if (state.previewMode()) {
        <div class="ds-preview-banner no-print" role="status">
          <span>
            <strong>Trainer Preview Mode</strong> — Changes made during preview do not affect learner progress.
          </span>
          <button
            type="button"
            class="ds-btn ds-btn-navy ds-btn-sm"
            (click)="returnToTrainer()"
          >
            Return to Trainer Editor
          </button>
        </div>
      }

      <main class="ds-main">
        <router-outlet></router-outlet>
      </main>

      <app-ds-welcome-modal></app-ds-welcome-modal>
      <app-ds-product-tour-overlay></app-ds-product-tour-overlay>
    </div>
  `,
})
export class DebugSimShellComponent implements OnInit {
  protected readonly state = inject(DebugSimStateService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.state.loadPreferences().subscribe(() => {
      if (this.router.url === '/debugsim' || this.router.url === '/debugsim/') {
        this.state.maybeShowWelcome();
      }
    });
  }

  protected returnToTrainer(): void {
    void this.router.navigate(['/debugsim/trainer']);
  }
}
