import { DatePipe, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { CaseFile } from '../../../core/models/case-file.model';
import { AuthService } from '../../../core/services/auth.service';
import { CaseService } from '../../../core/services/case.service';
import { ProfileService } from '../../../core/services/profile.service';
import { DraftTagComponent } from '../../../shared/components/draft-tag/draft-tag.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';
import { CatalogChip, CatalogFiltersComponent } from '../catalog-filters/catalog-filters.component';

@Component({
  selector: 'app-case-list',
  imports: [RouterLink, FormsModule, DatePipe, TitleCasePipe, CaseRefPipe, StatusBadgeComponent, DraftTagComponent, CatalogFiltersComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-list.component.html',
  styleUrl: './case-list.component.scss',
})
export class CaseListComponent {
  protected readonly caseService = inject(CaseService);
  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);

  /**
   * The ids of the cases the signed-in player solved, from their profile. null = not known: signed out,
   * still loading, or the request failed. It is asked only once the user is known (currentUser), never with
   * a stored token that may be expired: that 401 would send a visitor of this public page to /login.
   */
  protected readonly solvedIds = toSignal(
    toObservable(this.auth.currentUser).pipe(
      map((user) => user?.username ?? null),
      distinctUntilChanged(),
      // switchMap drops the old request when the user changes, so one user never sees another's answer
      switchMap((username) =>
        username === null
          ? of(null)
          : this.profileService.get().pipe(
              map((profile) => new Set(profile.solved.map((s) => s.caseId))),
              catchError(() => of(null)),
              startWith(null),
            ),
      ),
    ),
    { initialValue: null },
  );

  // Filter state lives in signals...
  protected readonly search = signal('');
  private readonly chosenChip = signal<CatalogChip>('ALL');

  /** The chip really applied: Solved and Not solved fall back to All when the solved cases are not known. */
  protected readonly chip = computed<CatalogChip>(() => {
    const chip = this.chosenChip();
    const needsPlayer = chip === 'SOLVED' || chip === 'NOT_SOLVED';
    return needsPlayer && this.solvedIds() === null ? 'ALL' : chip;
  });

  // ...and the visible rows are derived from them (and from the loaded cases). Both must match.
  protected readonly filtered = computed(() => {
    const text = this.search().trim().toLowerCase();
    const chip = this.chip();
    return this.caseService.cases().filter((c) => {
      const haystack = `${c.title} ${c.code} ${c.category} ${c.location} ${c.victimName}`.toLowerCase();
      return this.matchesChip(c, chip) && haystack.includes(text);
    });
  });

  constructor() {
    this.caseService.load();
  }

  protected choose(chip: CatalogChip): void {
    this.chosenChip.set(chip);
  }

  private matchesChip(c: CaseFile, chip: CatalogChip): boolean {
    switch (chip) {
      case 'ALL':
        return true;
      case 'SOLVED':
        return this.solvedIds()?.has(c.id) ?? false;
      case 'NOT_SOLVED':
        return !this.solvedIds()?.has(c.id);
      default:
        return c.difficulty === chip;
    }
  }
}
