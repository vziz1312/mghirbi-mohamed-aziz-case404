import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Reusable: the top of the dashboard (small line with the day, page title, two links).
 * It only displays what it is given.
 */
@Component({
  selector: 'app-dashboard-hero',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-hero.component.html',
  styleUrl: './dashboard-hero.component.scss',
})
export class DashboardHeroComponent {
  readonly weekday = input.required<string>();
  readonly signedIn = input(false);
  /** True only once we know this user has solved or written something: "back" is never guessed. */
  readonly returning = input(false);
}
