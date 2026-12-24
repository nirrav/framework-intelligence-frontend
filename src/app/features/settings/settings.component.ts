import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { CurrentUserService } from '../../core/services/current-user.service';
import { formatDateTime } from '../../core/utils/format.util';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-settings',
  imports: [StatusBadgeComponent],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Your account information and session status.</p>
        </div>
        <button
          type="button"
          class="btn btn-secondary"
          [disabled]="checking()"
          (click)="checkSession()"
        >
          {{ checking() ? 'Checking...' : 'Check Session' }}
        </button>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Account</h2>
          <app-status-badge
            [label]="currentUser.roleLabel() || 'Signed out'"
            [tone]="currentUser.isTrainer() ? 'primary' : currentUser.isDeveloper() ? 'info' : 'success'"
          ></app-status-badge>
        </div>
        <div class="card-body">
          <dl class="detail-list">
            <dt>Username</dt>
            <dd>{{ currentUser.displayName() || '—' }}</dd>
            <dt>Email</dt>
            <dd>{{ currentUser.email() || '—' }}</dd>
            <dt>Role</dt>
            <dd>{{ currentUser.roleLabel() || '—' }}</dd>
            <dt>Session Status</dt>
            <dd>
              <app-status-badge
                [label]="sessionState() === 'valid' ? 'Active' : sessionState() === 'invalid' ? 'Expired' : 'Checking'"
                [tone]="sessionState() === 'valid' ? 'success' : sessionState() === 'invalid' ? 'danger' : 'neutral'"
                [dot]="true"
              ></app-status-badge>
            </dd>
            <dt>Session Expires</dt>
            <dd>{{ formatDateTime(currentUser.expiresAt()) }}</dd>
          </dl>
        </div>
      </div>

      @if (currentUser.isDeveloper()) {
        <div class="alert alert-info">
          Developer accounts use the Developer Workspace with direct access to the Developer Mentor
          and the published Incident Explorer.
        </div>
      }
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly checking = signal(false);
  protected readonly sessionState = signal<'unknown' | 'valid' | 'invalid'>('unknown');
  protected readonly formatDateTime = formatDateTime;

  ngOnInit(): void {
    this.checkSession();
  }

  protected checkSession(): void {
    this.checking.set(true);
    this.auth.refreshSessionStatus().subscribe({
      next: (status) => {
        this.sessionState.set(status.valid ? 'valid' : 'invalid');
        this.checking.set(false);
      },
      error: () => {
        this.sessionState.set('invalid');
        this.checking.set(false);
      },
    });
  }
}
