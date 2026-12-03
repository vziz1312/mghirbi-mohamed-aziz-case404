import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BOARD_HEIGHT, BOARD_WIDTH, DrawnString } from '../board-state';

/** The line that follows the pointer while a new string is being dragged. */
export interface DraftLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Reusable: the strings of the Investigation board. Each is a coloured line, a much wider invisible
 * line on top of it that is easy to click or tap, and a small tag in its middle that the keyboard can
 * reach. It lies UNDER the cards and catches no pointer except on those two targets.
 */
@Component({
  selector: 'app-board-strings',
  imports: [TitleCasePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-strings.component.html',
  styleUrl: './board-strings.component.scss',
})
export class BoardStringsComponent {
  readonly lines = input.required<DrawnString[]>();
  /** Each string read as a sentence, by id: the accessible name of its tag. */
  readonly names = input.required<ReadonlyMap<string, string>>();
  readonly selectedId = input<string | null>(null);
  readonly draft = input<DraftLine | null>(null);

  readonly picked = output<string>();

  protected readonly width = BOARD_WIDTH;
  protected readonly height = BOARD_HEIGHT;
}
