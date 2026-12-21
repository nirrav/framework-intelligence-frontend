import { Injectable, computed, inject } from '@angular/core';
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
  readonly canAccessLearnerWorkspace = computed(
    () => this.auth.role() === 'LEARNER' || this.auth.role() === 'DEVELOPER',
  );

  readonly displayName = computed(() => this.auth.user()?.username ?? '');
  readonly email = computed(() => this.auth.user()?.email ?? '');
  readonly roleLabel = computed(() => {
    switch (this.auth.role()) {
      case 'TRAINER':
        return 'Trainer';
      case 'LEARNER':
        return 'Learner';
      case 'DEVELOPER':
        return 'Developer';
      default:
        return '';
    }
  });
}
