import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** One figure of the row. A null value means "not known yet" and is shown as a dash, never as 0. */
export interface Stat {
  label: string;
  value: number | null;
  note?: string;
}

/** Reusable: a row of figures. It only displays what it is given. */
@Component({
  selector: 'app-dashboard-stats',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-stats.component.html',
  styleUrl: './dashboard-stats.component.scss',
})
export class DashboardStatsComponent {
  readonly stats = input.required<Stat[]>();
}
