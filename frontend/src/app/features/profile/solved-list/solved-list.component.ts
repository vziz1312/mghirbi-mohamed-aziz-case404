import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SolvedCase } from '../../../core/models/profile.model';
import { formatDay, utcToday } from '../../../core/utils/heatmap';
import { DifficultyTagComponent } from '../../../shared/components/difficulty-tag/difficulty-tag.component';

/**
 * Reusable: the "Cases solved" list of the profile, most recent first (the order the server sends).
 * It only displays what it is given and makes no request. The date of a solve is its UTC day, read from
 * the ISO text, so it matches the heatmap square of that solve.
 */
@Component({
  selector: 'app-solved-list',
  imports: [RouterLink, DifficultyTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './solved-list.component.html',
  styleUrl: './solved-list.component.scss',
})
export class SolvedListComponent {
  readonly solved = input.required<SolvedCase[]>();
  /** Today (UTC, yyyy-MM-dd): the year is only written for a solve of an earlier year. */
  readonly today = input(utcToday());

  protected readonly rows = computed(() =>
    this.solved().map((s) => {
      const date = s.solvedAt.slice(0, 10);   // "2026-11-12T20:00:00Z" -> "2026-11-12", the UTC day
      const sameYear = date.slice(0, 4) === this.today().slice(0, 4);
      return { ...s, date, day: sameYear ? formatDay(date) : `${formatDay(date)} ${date.slice(0, 4)}` };
    }),
  );
}
