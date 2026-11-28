import { Routes } from '@angular/router';

/**
 * Every page is lazy-loaded: its code is only downloaded when the user opens it.
 * Order matters: 'cases/new' must come before 'cases/:id'.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Overview · CASE/404',
    loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'cases',
    title: 'Case archive · CASE/404',
    loadComponent: () => import('./features/cases/case-list/case-list.component').then((m) => m.CaseListComponent),
  },
  {
    path: 'cases/new',
    title: 'Open a case · CASE/404',
    loadComponent: () => import('./features/cases/case-form/case-form.component').then((m) => m.CaseFormComponent),
  },
  {
    path: 'cases/:id',
    title: 'Case file · CASE/404',
    loadComponent: () => import('./features/cases/case-detail/case-detail.component').then((m) => m.CaseDetailComponent),
  },
  {
    path: 'cases/:id/edit',
    title: 'Edit case · CASE/404',
    loadComponent: () => import('./features/cases/case-form/case-form.component').then((m) => m.CaseFormComponent),
  },
  {
    path: 'cases/:caseId/suspects/new',
    title: 'New suspect · CASE/404',
    loadComponent: () => import('./features/suspects/suspect-form/suspect-form.component').then((m) => m.SuspectFormComponent),
  },
  {
    path: 'suspects/:id/edit',
    title: 'Edit suspect · CASE/404',
    loadComponent: () => import('./features/suspects/suspect-form/suspect-form.component').then((m) => m.SuspectFormComponent),
  },
  {
    path: 'cases/:caseId/evidence/new',
    title: 'New evidence · CASE/404',
    loadComponent: () => import('./features/evidence/evidence-form/evidence-form.component').then((m) => m.EvidenceFormComponent),
  },
  {
    path: 'evidence/:id/edit',
    title: 'Edit evidence · CASE/404',
    loadComponent: () => import('./features/evidence/evidence-form/evidence-form.component').then((m) => m.EvidenceFormComponent),
  },
  {
    path: 'login',
    title: 'Sign in · CASE/404',
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    title: 'Register · CASE/404',
    loadComponent: () => import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: '**',
    title: 'Not found · CASE/404',
    loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
