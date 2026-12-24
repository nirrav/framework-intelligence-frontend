import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { FieApiError } from '../../core/interceptors/api-error.interceptor';
import { AuthService } from '../../core/services/auth.service';
import { CurrentUserService } from '../../core/services/current-user.service';
import { NotificationService } from '../../core/services/notification.service';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  if (newPassword && confirmPassword && newPassword !== confirmPassword) {
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  template: `
    <div class="login-page">
      <div class="login-card">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">F</div>
          <div>
            <h1 class="brand-title">Change Default Password</h1>
            <p class="brand-subtitle">
              Action required before accessing your workspace
            </p>
          </div>
        </div>

        <div class="alert alert-warning mb-4" role="status">
          You are signed in as <strong>{{ currentUser.displayName() }}</strong>
          ({{ currentUser.email() }}). Please replace the default password with a personal
          password of at least 8 characters.
        </div>

        @if (errorMessage()) {
          <div class="alert alert-danger mb-4" role="alert">{{ errorMessage() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-field mb-3">
            <label class="form-label" for="currentPassword">Current password</label>
            <input
              id="currentPassword"
              [type]="showPasswords() ? 'text' : 'password'"
              class="input"
              autocomplete="current-password"
              placeholder="Enter current password"
              formControlName="currentPassword"
            />
            @if (form.controls.currentPassword.touched && form.controls.currentPassword.invalid) {
              <span class="form-error">Current password is required.</span>
            }
          </div>

          <div class="form-field mb-3">
            <label class="form-label" for="newPassword">New password</label>
            <input
              id="newPassword"
              [type]="showPasswords() ? 'text' : 'password'"
              class="input"
              autocomplete="new-password"
              placeholder="Minimum 8 characters"
              formControlName="newPassword"
            />
            @if (form.controls.newPassword.touched && form.controls.newPassword.hasError('required')) {
              <span class="form-error">New password is required.</span>
            } @else if (
              form.controls.newPassword.touched && form.controls.newPassword.hasError('minlength')
            ) {
              <span class="form-error">New password must be at least 8 characters long.</span>
            } @else if (
              form.controls.newPassword.touched &&
              form.controls.newPassword.value.trim() === 'superuser'
            ) {
              <span class="form-error">New password cannot be the default password.</span>
            }
          </div>

          <div class="form-field mb-3">
            <label class="form-label" for="confirmPassword">Confirm new password</label>
            <input
              id="confirmPassword"
              [type]="showPasswords() ? 'text' : 'password'"
              class="input"
              autocomplete="new-password"
              placeholder="Re-enter new password"
              formControlName="confirmPassword"
            />
            @if (form.controls.confirmPassword.touched && form.controls.confirmPassword.invalid) {
              <span class="form-error">Please confirm your new password.</span>
            } @else if (
              form.controls.confirmPassword.touched && form.hasError('passwordMismatch')
            ) {
              <span class="form-error">Passwords do not match.</span>
            }
          </div>

          <div class="mb-4 flex items-center justify-between">
            <label class="flex items-center gap-2 text-small text-secondary" style="cursor: pointer">
              <input
                type="checkbox"
                [checked]="showPasswords()"
                (change)="showPasswords.set(!showPasswords())"
              />
              Show passwords
            </label>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              (click)="signOut()"
              [disabled]="submitting()"
            >
              Sign out
            </button>
          </div>

          <button type="submit" class="btn btn-primary btn-lg login-btn" [disabled]="submitting()">
            @if (submitting()) {
              <span class="spinner spinner-light"></span>
              Updating password...
            } @else {
              Update password &amp; continue
            }
          </button>
        </form>
      </div>
    </div>
  `,
  styleUrl: './login.component.scss',
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly showPasswords = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator },
  );

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.form.getRawValue();
    if (newPassword === 'superuser') {
      this.errorMessage.set('New password cannot be the default password.');
      return;
    }
    if (newPassword === currentPassword) {
      this.errorMessage.set('New password must be different from your current password.');
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.changePassword(currentPassword, newPassword, confirmPassword).subscribe({
      next: (profile) => {
        this.submitting.set(false);
        this.notifications.success('Password updated. Welcome to Framework Intelligence Engine.');
        const target = this.auth.homeRouteForRole(profile.role);
        void this.router.navigateByUrl(target ?? '/login');
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof FieApiError) {
          this.errorMessage.set(err.message);
        } else if (err instanceof Error) {
          this.errorMessage.set(err.message);
        } else {
          this.errorMessage.set('Unable to update password. Please try again.');
        }
      },
    });
  }

  protected signOut(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigateByUrl('/login');
    });
  }
}
