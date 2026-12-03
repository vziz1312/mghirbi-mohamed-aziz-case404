import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Statement, Suspect } from '../../../core/models/suspect.model';

/**
 * Reusable: each suspect with their testimony, one sentence per list item.
 * Every sentence keeps its id in the DOM (data-statement-id). Sentences the player already proved
 * contradicted carry a brass marker; flagging itself happens in the Investigation room dialog.
 * When the case board is open each sentence has a Pin button. This panel makes no request.
 */
@Component({
  selector: 'app-statements-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './statements-panel.component.html',
  styleUrl: './statements-panel.component.scss',
})
export class StatementsPanelComponent {
  readonly suspects = input.required<Suspect[]>();
  /** Ids of the sentences the server confirmed as contradicted (from my-flags). They get the brass marker. */
  readonly foundIds = input<ReadonlySet<number>>(new Set());
  /** Show a Pin button on every sentence (the private case board is open). */
  readonly pinnable = input(false);
  /** Ids of the sentences pinned on the board: their Pin button is pressed. */
  readonly pinnedIds = input<ReadonlySet<number>>(new Set());

  /** The player pressed Pin on one sentence (its id): pin it, or unpin it if it is pinned. */
  readonly pinToggled = output<number>();

  /** Sentences in the order they were said, whatever order the API sent them in. */
  protected readonly sorted = computed(() =>
    this.suspects().map((suspect) => ({
      suspect,
      statements: [...suspect.statements].sort((a, b) => a.position - b.position),
    })),
  );

  protected isFound(statementId: number): boolean {
    return this.foundIds().has(statementId);
  }

  protected isPinned(statementId: number): boolean {
    return this.pinnedIds().has(statementId);
  }

  protected trackStatement(statement: Statement): number {
    return statement.id;
  }
}
