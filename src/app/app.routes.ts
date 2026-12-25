import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'projects', pathMatch: 'full' },
  {
    path: 'projects',
    loadComponent: () => import('./pages/projects/projects-page.component')
      .then(m => m.ProjectsPageComponent),
  },
  {
    path: 'builder/:projectId',
    loadComponent: () => import('./pages/builder/builder-page.component')
      .then(m => m.BuilderPageComponent),
  },
  {
    path: 'preview/:projectId',
    loadComponent: () => import('./pages/preview/preview-page.component')
      .then(m => m.PreviewPageComponent),
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings-page.component')
      .then(m => m.SettingsPageComponent),
  },
  { path: '**', redirectTo: 'projects' },
];
