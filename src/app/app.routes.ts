import { Routes } from '@angular/router';
import {
  learnerGuard,
  loginRedirectGuard,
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
        path: 'knowledge-bases',
        loadComponent: () =>
          import('./features/trainer/trainer-knowledge-bases.component').then(
            (m) => m.TrainerKnowledgeBasesComponent,
          ),
      },
      {
        path: 'batch-imports',
        loadComponent: () =>
          import('./features/trainer/trainer-batch-history.component').then(
            (m) => m.TrainerBatchHistoryComponent,
          ),
      },
      {
        path: 'add-knowledge',
        redirectTo: 'knowledge-bases',
        pathMatch: 'full',
      },
      {
        path: 'knowledge-explorer',
        loadComponent: () =>
          import('./features/knowledge-explorer/knowledge-explorer.component').then(
            (m) => m.KnowledgeExplorerComponent,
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
  // Legacy path redirects safely through guards
  { path: 'dashboard', redirectTo: 'trainer/dashboard' },
  { path: 'knowledge-bases', redirectTo: 'trainer/knowledge-bases' },
  { path: 'knowledge-configurator', redirectTo: 'trainer/add-knowledge' },
  { path: 'knowledge-explorer', redirectTo: 'trainer/knowledge-explorer' },
  { path: 'investigations', redirectTo: 'learner/investigations' },
  { path: 'investigations/new', redirectTo: 'learner/start-investigation' },
  { path: 'investigations/:id', redirectTo: 'learner/investigations/:id' },
  { path: '**', redirectTo: 'login' },
];
