import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, input, signal, viewChild } from '@angular/core';
import { ActivityDay } from '../../../core/models/profile.model';
import { HeatCell, HeatLevel, buildHeatGrid, formatMonthYear, utcToday } from '../../../core/utils/heatmap';

/** The five steps of the legend: a level and the text shown under its square. */
const LEGEND: { level: HeatLevel; text: string }[] = [
  { level: 0, text: '0' },
  { level: 1, text: '1' },
  { level: 2, text: '2' },
  { level: 3, text: '3' },
  { level: 4, text: '4+' },
];

/**
 * Reusable: one square per day for the last year (53 weeks x 7 days), redder the more cases were solved
 * that day. It only draws what `buildHeatGrid` returns and makes no request.
 * Every drawn square has a text label ("3 cases solved on 12 Nov"). Days with a solve can be focused with
 * the keyboard, and the label of the hovered or focused square is also shown in a line under the grid.
 * Days are UTC days, as sent by the server: they are never converted to the local time zone.
 */
@Component({
  selector: 'app-activity-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity-heatmap.component.html',
  styleUrl: './activity-heatmap.component.scss',
})
export class ActivityHeatmapComponent {
  readonly activity = input.required<ActivityDay[]>();
  /** The last day of the grid (UTC, yyyy-MM-dd). Today unless a test says otherwise. */
  readonly today = input(utcToday());

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  protected readonly legend = LEGEND;
  protected readonly grid = computed(() => buildHeatGrid(this.activity(), this.today()));
  /** Column by column, Monday first: the order the CSS grid fills the squares. */
  protected readonly cells = computed(() => this.grid().weeks.flat());

  /** Cases solved inside the 365-day window. */
  protected readonly total = computed(() =>
    this.cells().reduce((sum, cell) => (cell && !cell.outside ? sum + cell.count : sum), 0),
  );

  /** "Dec 2025 – Nov 2026": from the first day of the window to today. */
  protected readonly range = computed(() => {
    const first = this.cells().find((cell) => cell !== null && !cell.outside);
    return first ? `${formatMonthYear(first.date)} – ${formatMonthYear(this.today())}` : '';
  });

  /** The square under the pointer or the keyboard focus, shown in the line under the grid. */
  protected readonly active = signal<HeatCell | null>(null);

  constructor() {
    // Today is the rightmost column: on a narrow screen start there, where the recent days are.
    afterNextRender(() => {
      const box = this.scroller()?.nativeElement;
      if (box) {
        box.scrollLeft = box.scrollWidth;
      }
    });
  }
}
