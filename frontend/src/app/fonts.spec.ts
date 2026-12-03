import { Type } from '@angular/core';
import { AppComponent } from './app.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { CaseDetailComponent } from './features/cases/case-detail/case-detail.component';
import { CaseFormComponent } from './features/cases/case-form/case-form.component';
import { CaseListComponent } from './features/cases/case-list/case-list.component';
import { CaseManageComponent } from './features/cases/case-manage/case-manage.component';
import { ContradictionEditorComponent } from './features/cases/contradiction-editor/contradiction-editor.component';
import { ProgressPanelComponent } from './features/cases/progress-panel/progress-panel.component';
import { SolutionEditorComponent } from './features/cases/solution-editor/solution-editor.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { DashboardHeroComponent } from './features/dashboard/dashboard-hero/dashboard-hero.component';
import { DashboardStatsComponent } from './features/dashboard/dashboard-stats/dashboard-stats.component';
import { UnsolvedCasesComponent } from './features/dashboard/unsolved-cases/unsolved-cases.component';
import { EvidenceFormComponent } from './features/evidence/evidence-form/evidence-form.component';
import { AccusationFormComponent } from './features/investigation/accusation-form/accusation-form.component';
import { BoardNoteComponent } from './features/investigation/board-note/board-note.component';
import { BoardSurfaceComponent } from './features/investigation/board-surface/board-surface.component';
import { CaseBoardComponent } from './features/investigation/case-board/case-board.component';
import { CaseNotesComponent } from './features/investigation/case-notes/case-notes.component';
import { ContradictionsListComponent } from './features/investigation/contradictions-list/contradictions-list.component';
import { EvidenceViewerComponent } from './features/investigation/evidence-viewer/evidence-viewer.component';
import { InvestigationBoardDialogComponent } from './features/investigation/investigation-board/board-dialog/board-dialog.component';
import { BoardCardComponent } from './features/investigation/investigation-board/board-card/board-card.component';
import { BoardStringEditorComponent } from './features/investigation/investigation-board/board-string-editor/board-string-editor.component';
import { BoardStringsComponent } from './features/investigation/investigation-board/board-strings/board-strings.component';
import { BoardTrailComponent } from './features/investigation/investigation-board/board-trail/board-trail.component';
import { BoardTrayComponent } from './features/investigation/investigation-board/board-tray/board-tray.component';
import { InvestigationRoomDialogComponent } from './features/investigation/investigation-room-dialog/investigation-room-dialog.component';
import { InvestigationComponent } from './features/investigation/investigation.component';
import { StatementsPanelComponent } from './features/investigation/statements-panel/statements-panel.component';
import { VerdictPanelComponent } from './features/investigation/verdict-panel/verdict-panel.component';
import { LandingFooterComponent } from './features/landing/landing-footer/landing-footer.component';
import { LandingHeroComponent } from './features/landing/landing-hero/landing-hero.component';
import { LandingHowItWorksComponent } from './features/landing/landing-how-it-works/landing-how-it-works.component';
import { LandingRecordComponent } from './features/landing/landing-record/landing-record.component';
import { LandingWallComponent } from './features/landing/landing-wall/landing-wall.component';
import { LandingWriteYourOwnComponent } from './features/landing/landing-write-your-own/landing-write-your-own.component';
import { LandingComponent } from './features/landing/landing.component';
import { NotFoundComponent } from './features/not-found/not-found.component';
import { ActivityHeatmapComponent } from './features/profile/activity-heatmap/activity-heatmap.component';
import { CreatedListComponent } from './features/profile/created-list/created-list.component';
import { ProfileEditComponent } from './features/profile/profile-edit/profile-edit.component';
import { ProfileComponent } from './features/profile/profile.component';
import { SolvedListComponent } from './features/profile/solved-list/solved-list.component';
import { SuspectFormComponent } from './features/suspects/suspect-form/suspect-form.component';
import { AccountMenuComponent } from './layout/account-menu/account-menu.component';
import { HeaderComponent } from './layout/header.component';
import { AvatarPickerComponent } from './shared/components/avatar-picker/avatar-picker.component';
import { AvatarComponent } from './shared/components/avatar/avatar.component';
import { ConfirmDeleteComponent } from './shared/components/confirm-delete/confirm-delete.component';
import { DifficultyTagComponent } from './shared/components/difficulty-tag/difficulty-tag.component';
import { DraftTagComponent } from './shared/components/draft-tag/draft-tag.component';
import { FormFieldComponent } from './shared/components/form-field/form-field.component';
import { LogoComponent } from './shared/components/logo/logo.component';
import { StatusBadgeComponent } from './shared/components/status-badge/status-badge.component';

/**
 * A guard on the fonts of the whole app. It reads the compiled CSS of every component (no rendering needed), so a
 * component added or changed later cannot quietly go back to the old fonts.
 * Rules: all text is Inter (and Anton for titles), so no component uses --font-mono (the board note was the last one,
 * moved in Group 5); only Inter 400 and 600 are
 * loaded, so no component asks for weight 500 (it would silently show as 400).
 */
const components: Type<unknown>[] = [
  AppComponent,
  LoginComponent,
  RegisterComponent,
  CaseDetailComponent,
  CaseFormComponent,
  CaseListComponent,
  CaseManageComponent,
  ContradictionEditorComponent,
  ProgressPanelComponent,
  SolutionEditorComponent,
  DashboardComponent,
  DashboardHeroComponent,
  DashboardStatsComponent,
  UnsolvedCasesComponent,
  EvidenceFormComponent,
  AccusationFormComponent,
  BoardNoteComponent,
  BoardSurfaceComponent,
  CaseBoardComponent,
  CaseNotesComponent,
  ContradictionsListComponent,
  EvidenceViewerComponent,
  InvestigationComponent,
  InvestigationRoomDialogComponent,
  InvestigationBoardDialogComponent,
  BoardCardComponent,
  BoardStringEditorComponent,
  BoardStringsComponent,
  BoardTrailComponent,
  BoardTrayComponent,
  StatementsPanelComponent,
  VerdictPanelComponent,
  LandingFooterComponent,
  LandingHeroComponent,
  LandingHowItWorksComponent,
  LandingRecordComponent,
  LandingWallComponent,
  LandingWriteYourOwnComponent,
  LandingComponent,
  NotFoundComponent,
  ActivityHeatmapComponent,
  CreatedListComponent,
  ProfileEditComponent,
  ProfileComponent,
  SolvedListComponent,
  SuspectFormComponent,
  AccountMenuComponent,
  HeaderComponent,
  AvatarPickerComponent,
  AvatarComponent,
  ConfirmDeleteComponent,
  DifficultyTagComponent,
  DraftTagComponent,
  FormFieldComponent,
  LogoComponent,
  StatusBadgeComponent,
];

/** The CSS a component carries, as the compiler produced it (the same text Angular puts in the page). */
function cssOf(component: Type<unknown>): string {
  const definition = (component as unknown as { ɵcmp?: { styles?: string[] } }).ɵcmp;
  return (definition?.styles ?? []).join('\n');
}

/** Class names for the messages. The test bundler renames a class like Foo to _Foo, so the underscore is dropped. */
const names = (offenders: Type<unknown>[]) => offenders.map((c) => c.name.replace(/^_/, '')).sort();

describe('fonts of the components', () => {
  it('reads real CSS (so the checks below are not empty)', () => {
    // In the compiled CSS a custom property reads like var(--%NS%font-sans): the %NS% is filled in at run time
    expect(cssOf(HeaderComponent)).toContain('font-display');
    expect(cssOf(LandingHeroComponent)).toContain('font-display');
    expect(components.filter((c) => cssOf(c) !== '').length).toBeGreaterThan(30);
  });

  it('no component uses the monospace font: all text is Inter (and Anton for titles)', () => {
    const offenders = components.filter((c) => cssOf(c).includes('font-mono'));

    expect(names(offenders)).toEqual([]);
  });

  it('no component asks for weight 500: only Inter 400 and 600 (and Anton 400) are loaded', () => {
    const offenders = components.filter((c) => /font-weight\s*:\s*500/.test(cssOf(c)));

    expect(names(offenders)).toEqual([]);
  });

  it('no component uses the serif font: Newsreader is no longer used by any text', () => {
    const offenders = components.filter((c) => cssOf(c).includes('font-serif'));

    expect(names(offenders)).toEqual([]);
  });
});
