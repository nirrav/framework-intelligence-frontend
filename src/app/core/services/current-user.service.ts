import { Injectable, computed, inject } from '@angular/core';
import { resolveHomeRouteForRole, roleDisplayLabel } from '../models/auth.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CurrentUserService {
  private readonly auth = inject(AuthService);

  readonly user = this.auth.user;
  readonly role = this.auth.role;
  readonly expiresAt = this.auth.expiresAt;
  readonly isAuthenticated = this.auth.isAuthenticated;

  readonly isTrainer = computed(() => this.auth.role() === 'TRAINER');
  readonly isLearner = computed(() => this.auth.role() === 'LEARNER');
  readonly isDeveloper = computed(() => this.auth.role() === 'DEVELOPER');
  readonly canAccessLearnerWorkspace = computed(() => this.auth.role() === 'LEARNER');
  readonly canAccessDeveloperWorkspace = computed(() => this.auth.role() === 'DEVELOPER');
  readonly canManageIncidents = computed(
    () =>
      this.auth.role() === 'TRAINER' &&
      (this.auth.user()?.permissions?.includes('INCIDENT_MANAGE') ?? true),
  );
  readonly homeRoute = computed(() => resolveHomeRouteForRole(this.auth.role()));

  readonly displayName = computed(() => this.auth.user()?.username ?? '');
  readonly email = computed(() => this.auth.user()?.email ?? '');
  readonly roleLabel = computed(() => roleDisplayLabel(this.auth.role()));
}
