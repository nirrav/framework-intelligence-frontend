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
  selector: 'app-developer-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StatusBadgeComponent],
  templateUrl: './developer-layout.component.html',
  styleUrl: './workspace-layout.scss',
  styles: `
    .dev-brand-mark {
      background: #0f766e !important;
    }

    .dev-sidebar .nav-link.active {
      background: #0f766e !important;
    }
  `,
})
export class DeveloperLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly sidebarOpen = signal(false);
  protected readonly loggingOut = signal(false);

  protected readonly navItems: NavLinkItem[] = [
    { label: 'Overview', route: '/developer/dashboard', exact: true },
    { label: 'Developer Mentor', route: '/developer/mentor' },
    { label: 'Incident Explorer', route: '/developer/incidents' },
    { label: 'Conversation History', route: '/developer/conversations' },
    { label: 'Profile', route: '/developer/settings' },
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
