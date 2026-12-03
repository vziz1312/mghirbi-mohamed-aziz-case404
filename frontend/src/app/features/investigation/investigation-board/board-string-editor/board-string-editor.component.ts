import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  MAX_LABEL_LENGTH,
  STRING_KINDS,
  StringKind,
} from '../board-state';

/** The size the editor is kept inside the board with. */
const WIDTH = 320;
const HEIGHT = 150;

/**
 * Reusable: the small panel of the selected string: its kind, its short label, and Delete.
 * It only displays and emits. It opens at the middle of the string, kept inside the board.
 */
@Component({
  selector: 'app-board-string-editor',
  imports: [TitleCasePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-string-editor.component.html',
  styleUrl: './board-string-editor.component.scss',
  host: {
    role: 'group',
    '[attr.aria-label]': "'Edit the string: ' + name()",
    '[style.left.px]': 'left()',
    '[style.top.px]': 'top()',
    '[style.width.px]': 'width',
  },
})
export class BoardStringEditorComponent {
  readonly name = input.required<string>();
  readonly kind = input.required<StringKind>();
  readonly label = input.required<string>();
  /** The middle of the string, in board pixels. */
  readonly x = input.required<number>();
  readonly y = input.required<number>();

  readonly kindChanged = output<StringKind>();
  readonly labelChanged = output<string>();
  readonly deleted = output<void>();

  protected readonly kinds = STRING_KINDS;
  protected readonly maxLength = MAX_LABEL_LENGTH;
  protected readonly width = WIDTH;

  protected readonly left = computed(() =>
    Math.min(Math.max(this.x() - WIDTH / 2, 0), BOARD_WIDTH - WIDTH),
  );
  protected readonly top = computed(() =>
    Math.min(Math.max(this.y() + 16, 0), BOARD_HEIGHT - HEIGHT),
  );

  protected onInput(event: Event): void {
    this.labelChanged.emit((event.target as HTMLInputElement).value);
  }
}
