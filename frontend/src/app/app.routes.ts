import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { caseOwnerGuard } from './core/guards/case-owner.guard';
import { guestGuard } from './core/guards/guest.guard';
import { playableGuard } from './core/guards/playable.guard';

/**
 * Every page is lazy-loaded: its code is only downloaded when the user opens it.
 * Order matters: 'cases/new' must come before 'cases/:id'.
 * '/' is the public landing page (the dashboard stays at /dashboard).
 * Reading (dashboard, list, case file) is public. The investigation room
 * (/cases/:id/investigate), managing a case (/cases/:id/manage), creating and editing,
 * and the account pages (/profile and /profile/edit, the user's own only) need authGuard: a logged-out visitor is sent to /login?returnUrl=... and comes back.
 * /cases/:id/manage and /cases/:id/edit also use caseOwnerGuard: only the author or an ADMIN gets in.
 * /cases/:id/investigate also uses playableGuard: a draft case (not playable yet) sends the user back to /cases/:id.
 * /login and /register use guestGuard: a signed-in user is sent to the dashboard.
 */
export const routes: Routes = [
  {
    // The opening page. It has its own header, so AppComponent hides the app header on '/'.
    path: '',
    pathMatch: 'full',
    title: 'Detective case files · CASE/404',
    loadComponent: () => import('./features/landing/landing.component').then((m) => m.LandingComponent),
  },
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
    canActivate: [authGuard],
    loadComponent: () => import('./features/cases/case-form/case-form.component').then((m) => m.CaseFormComponent),
  },
  {
    path: 'cases/:id',
    title: 'Case file · CASE/404',
    loadComponent: () => import('./features/cases/case-detail/case-detail.component').then((m) => m.CaseDetailComponent),
  },
  {
    path: 'cases/:id/manage',
    title: 'Manage case · CASE/404',
    canActivate: [authGuard, caseOwnerGuard],
    loadComponent: () => import('./features/cases/case-manage/case-manage.component').then((m) => m.CaseManageComponent),
  },
  {
    path: 'cases/:id/investigate',
    title: 'Investigation · CASE/404',
    canActivate: [authGuard, playableGuard],
    loadComponent: () => import('./features/investigation/investigation.component').then((m) => m.InvestigationComponent),
  },
  {
    path: 'cases/:id/edit',
    title: 'Edit case · CASE/404',
    canActivate: [authGuard, caseOwnerGuard],
    loadComponent: () => import('./features/cases/case-form/case-form.component').then((m) => m.CaseFormComponent),
  },
  {
    path: 'cases/:caseId/suspects/new',
    title: 'New suspect · CASE/404',
    canActivate: [authGuard],
    loadComponent: () => import('./features/suspects/suspect-form/suspect-form.component').then((m) => m.SuspectFormComponent),
  },
  {
    path: 'suspects/:id/edit',
    title: 'Edit suspect · CASE/404',
    canActivate: [authGuard],
    loadComponent: () => import('./features/suspects/suspect-form/suspect-form.component').then((m) => m.SuspectFormComponent),
  },
  {
    path: 'cases/:caseId/evidence/new',
    title: 'New evidence · CASE/404',
    canActivate: [authGuard],
    loadComponent: () => import('./features/evidence/evidence-form/evidence-form.component').then((m) => m.EvidenceFormComponent),
  },
  {
    path: 'evidence/:id/edit',
    title: 'Edit evidence · CASE/404',
    canActivate: [authGuard],
    loadComponent: () => import('./features/evidence/evidence-form/evidence-form.component').then((m) => m.EvidenceFormComponent),
  },
  {
    path: 'profile',
    title: 'Account · CASE/404',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile.component').then((m) => m.ProfileComponent),
  },
  {
    path: 'profile/edit',
    title: 'Edit profile · CASE/404',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/profile-edit/profile-edit.component').then((m) => m.ProfileEditComponent),
  },
  {
    path: 'login',
    title: 'Sign in · CASE/404',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    title: 'Register · CASE/404',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    // Explicit URL that guards redirect to (missing case, bad id). Same page as the '**' wildcard below.
    path: 'not-found',
    title: 'Not found · CASE/404',
    loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
  {
    path: '**',
    title: 'Not found · CASE/404',
    loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
