import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { CurrentUserService } from '../core/services/current-user.service';
import { StatusBadgeComponent } from '../shared/components/status-badge.component';

interface NavLinkItem {
  label: string;
  route: string;
  exact?: boolean;
}

@Component({
  selector: 'app-learner-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StatusBadgeComponent],
  templateUrl: './learner-layout.component.html',
  styleUrl: './workspace-layout.scss',
})
export class LearnerLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly sidebarOpen = signal(false);
  protected readonly loggingOut = signal(false);

  protected readonly navItems: NavLinkItem[] = [
    { label: 'Dashboard', route: '/learner/dashboard', exact: true },
    { label: 'Guided Mentor', route: '/learner/mentor' },
    { label: 'DebugSim Lab', route: '/debugsim' },
    { label: 'My Investigations', route: '/learner/investigations', exact: true },
    { label: 'Start Investigation', route: '/learner/start-investigation' },
    { label: 'Settings', route: '/learner/settings' },
  ];

  protected logout(): void {
    if (this.loggingOut()) return;
    this.loggingOut.set(true);
    this.auth.logout().subscribe(() => {
      this.loggingOut.set(false);
      void this.router.navigateByUrl('/login');
    });
  }
}
