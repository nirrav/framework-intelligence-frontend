import { Routes } from '@angular/router';
import {
  debugSimAccessGuard,
  developerGuard,
  learnerGuard,
  loginRedirectGuard,
  mustChangePasswordGuard,
  trainerGuard,
} from './core/guards/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    canActivate: [loginRedirectGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'change-password',
    canActivate: [mustChangePasswordGuard],
    loadComponent: () =>
      import('./features/auth/change-password.component').then((m) => m.ChangePasswordComponent),
  },
  {
    path: 'trainer',
    canActivate: [trainerGuard],
    loadComponent: () =>
      import('./layout/trainer-layout.component').then((m) => m.TrainerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/trainer/trainer-dashboard.component').then(
            (m) => m.TrainerDashboardComponent,
          ),
      },
      {
        path: 'incidents',
        loadComponent: () =>
          import('./features/trainer/trainer-incidents.component').then(
            (m) => m.TrainerIncidentsComponent,
          ),
      },
      {
        path: 'incidents/:id',
        loadComponent: () =>
          import('./features/trainer/trainer-incident-detail.component').then(
            (m) => m.TrainerIncidentDetailComponent,
          ),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/trainer/trainer-users.component').then(
            (m) => m.TrainerUsersComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  {
    path: 'learner',
    canActivate: [learnerGuard],
    loadComponent: () =>
      import('./layout/learner-layout.component').then((m) => m.LearnerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/learner/learner-dashboard.component').then(
            (m) => m.LearnerDashboardComponent,
          ),
      },
      {
        path: 'mentor',
        loadComponent: () =>
          import('./features/learner/learner-mentor.component').then(
            (m) => m.LearnerMentorComponent,
          ),
      },
      {
        path: 'investigations',
        loadComponent: () =>
          import('./features/learner/learner-investigations.component').then(
            (m) => m.LearnerInvestigationsComponent,
          ),
      },
      {
        path: 'start-investigation',
        loadComponent: () =>
          import('./features/learner/learner-start-investigation.component').then(
            (m) => m.LearnerStartInvestigationComponent,
          ),
      },
      {
        path: 'investigations/:id',
        loadComponent: () =>
          import('./features/learner/learner-results.component').then(
            (m) => m.LearnerResultsComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  {
    path: 'developer',
    canActivate: [developerGuard],
    loadComponent: () =>
      import('./layout/developer-layout.component').then((m) => m.DeveloperLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/developer/developer-dashboard.component').then(
            (m) => m.DeveloperDashboardComponent,
          ),
      },
      {
        path: 'mentor',
        loadComponent: () =>
          import('./features/developer/developer-mentor.component').then(
            (m) => m.DeveloperMentorComponent,
          ),
      },
      {
        path: 'conversations',
        loadComponent: () =>
          import('./features/developer/developer-conversations.component').then(
            (m) => m.DeveloperConversationsComponent,
          ),
      },
      {
        path: 'incidents',
        loadComponent: () =>
          import('./features/developer/incident-explorer.component').then(
            (m) => m.IncidentExplorerComponent,
          ),
      },
      {
        path: 'incidents/:id',
        loadComponent: () =>
          import('./features/developer/developer-incident-detail.component').then(
            (m) => m.DeveloperIncidentDetailComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  {
    path: 'debugsim',
    canActivate: [debugSimAccessGuard],
    loadChildren: () =>
      import('./features/debugsim/debugsim.routes').then((m) => m.DEBUGSIM_ROUTES),
  },
  // Legacy path redirects safely through guards
  { path: 'dashboard', redirectTo: 'trainer/dashboard' },
  { path: 'investigations', redirectTo: 'learner/investigations' },
  { path: 'investigations/new', redirectTo: 'learner/start-investigation' },
  { path: 'investigations/:id', redirectTo: 'learner/investigations/:id' },
  { path: '**', redirectTo: 'login' },
];
