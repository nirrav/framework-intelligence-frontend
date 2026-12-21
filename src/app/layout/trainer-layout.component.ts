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
  selector: 'app-trainer-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StatusBadgeComponent],
  templateUrl: './trainer-layout.component.html',
  styleUrl: './workspace-layout.scss',
})
export class TrainerLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly currentUser = inject(CurrentUserService);

  protected readonly sidebarOpen = signal(false);
  protected readonly loggingOut = signal(false);

  protected readonly navItems: NavLinkItem[] = [
    { label: 'Dashboard', route: '/trainer/dashboard', exact: true },
    { label: 'Knowledge Bases', route: '/trainer/knowledge-bases' },
    { label: 'XML Batch Imports', route: '/trainer/batch-imports' },
    { label: 'Knowledge Explorer', route: '/trainer/knowledge-explorer' },
    { label: 'Account', route: '/trainer/settings' },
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
