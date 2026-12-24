import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FieApiError } from '../../core/interceptors/api-error.interceptor';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly infoBanner = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'expired') {
      this.infoBanner.set('Your session expired. Please sign in again to continue.');
    }
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const { identifier, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.infoBanner.set(null);

    this.auth.login(identifier.trim(), password).subscribe({
      next: (profile) => {
        this.submitting.set(false);
        if (profile.mustChangePassword) {
          void this.router.navigateByUrl('/change-password');
          return;
        }
        const target = this.auth.homeRouteForRole(profile.role);
        if (!target) {
          this.errorMessage.set(
            'Your account does not have a supported workspace role. Contact an administrator.',
          );
          return;
        }
        void this.router.navigateByUrl(target);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof FieApiError) {
          if (err.code === 'INVALID_CREDENTIALS') {
            this.errorMessage.set('Incorrect email/username or password.');
          } else if (err.code === 'ACCOUNT_DISABLED') {
            this.errorMessage.set('This account is disabled. Contact an administrator.');
          } else if (err.code === 'MISSING_ROLE') {
            this.errorMessage.set(
              'Sign in succeeded, but your account role was missing from the server response. Contact an administrator.',
            );
          } else if (err.code === 'UNSUPPORTED_ROLE') {
            this.errorMessage.set(
              'Your account role is not supported by this workspace. Contact an administrator.',
            );
          } else if (err.code === 'BACKEND_UNREACHABLE') {
            this.errorMessage.set(
              'Unable to reach the server. Please make sure the backend is running and try again.',
            );
          } else if (err.status === 401) {
            this.errorMessage.set('Incorrect email/username or password.');
          } else if (err.status === 403) {
            this.errorMessage.set('Access denied. Please try again or contact an administrator.');
          } else {
            this.errorMessage.set(err.message);
          }
        } else if (err instanceof Error) {
          this.errorMessage.set(err.message);
        } else {
          this.errorMessage.set('Sign in failed. Please try again.');
        }
      },
    });
  }
}
