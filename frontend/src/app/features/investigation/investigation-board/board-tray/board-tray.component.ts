import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoardEvidence, BoardSuspect, TrayItem, cardKey } from '../board-state';

/** What the player took hold of in the tray. `label` is shown under the pointer during the drag. */
export interface TrayGrab {
  item: TrayItem;
  label: string;
  event: PointerEvent;
}

/**
 * Reusable: the left tray of the Investigation board. Dragging an entry puts it on the board; with the
 * keyboard, Enter does. A suspect or an exhibit already on the board cannot be taken again; the note
 * always can.
 */
@Component({
  selector: 'app-board-tray',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-tray.component.html',
  styleUrl: './board-tray.component.scss',
})
export class BoardTrayComponent {
  readonly suspects = input.required<BoardSuspect[]>();
  readonly evidence = input.required<BoardEvidence[]>();
  /** Keys of the cards already on the board. */
  readonly usedKeys = input.required<ReadonlySet<string>>();

  readonly grabbed = output<TrayGrab>();
  /** Enter on an entry. */
  readonly placed = output<TrayItem>();

  protected isUsed(kind: 'suspect' | 'evidence', id: number): boolean {
    return this.usedKeys().has(cardKey(kind, id));
  }

  protected grabCase(
    kind: 'suspect' | 'evidence',
    refId: number,
    label: string,
    event: PointerEvent,
  ): void {
    if (!this.isUsed(kind, refId)) {
      this.grabbed.emit({ item: { kind, refId }, label, event });
    }
  }

  protected grabNote(event: PointerEvent): void {
    this.grabbed.emit({ item: { kind: 'note' }, label: 'Note', event });
  }

  protected placeCase(kind: 'suspect' | 'evidence', refId: number, event: Event): void {
    event.preventDefault();
    if (!this.isUsed(kind, refId)) {
      this.placed.emit({ kind, refId });
    }
  }

  protected placeNote(event: Event): void {
    event.preventDefault();
    this.placed.emit({ kind: 'note' });
  }
}
