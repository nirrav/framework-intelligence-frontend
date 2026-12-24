import { Routes } from '@angular/router';
import { trainerGuard } from '../../core/guards/auth.guards';
import { DebugSimShellComponent } from './components/shared/debugsim-shell.component';

export const DEBUGSIM_ROUTES: Routes = [
  {
    path: '',
    component: DebugSimShellComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./components/dashboard/debugsim-dashboard.component').then(
            (m) => m.DebugSimDashboardComponent,
          ),
      },
      {
        path: 'technologies',
        loadComponent: () =>
          import('./components/technology-select/technology-select.component').then(
            (m) => m.TechnologySelectComponent,
          ),
      },
      {
        path: 'tracks/:tech',
        loadComponent: () =>
          import('./components/scenario-select/scenario-select.component').then(
            (m) => m.ScenarioSelectComponent,
          ),
      },
      {
        path: 'scenarios/:id/briefing',
        loadComponent: () =>
          import('./components/incident-briefing/incident-briefing.component').then(
            (m) => m.IncidentBriefingComponent,
          ),
      },
      {
        path: 'scenarios/:id/workspace',
        loadComponent: () =>
          import('./components/workspace/investigation-workspace.component').then(
            (m) => m.InvestigationWorkspaceComponent,
          ),
      },
      {
        path: 'scenarios/:id/submit',
        loadComponent: () =>
          import('./components/submission/root-cause-submission.component').then(
            (m) => m.RootCauseSubmissionComponent,
          ),
      },
      {
        path: 'scenarios/:id/report',
        loadComponent: () =>
          import('./components/report/final-report.component').then(
            (m) => m.FinalReportComponent,
          ),
      },
      {
        path: 'trainer',
        canActivate: [trainerGuard],
        loadComponent: () =>
          import('./components/trainer/trainer-dashboard.component').then(
            (m) => m.TrainerDashboardComponent,
          ),
      },
      {
        path: 'trainer/courses/:cid/scenarios/:sid',
        canActivate: [trainerGuard],
        loadComponent: () =>
          import('./components/trainer/scenario-editor.component').then(
            (m) => m.ScenarioEditorComponent,
          ),
      },
    ],
  },
];
