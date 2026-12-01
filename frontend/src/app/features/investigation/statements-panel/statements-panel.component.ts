import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Evidence } from '../../../core/models/evidence.model';
import { FlagRequest } from '../../../core/models/investigation.model';
import { Statement, Suspect } from '../../../core/models/suspect.model';
import { FlagFormComponent, FlagNotice } from '../flag-form/flag-form.component';

/**
 * Reusable: each suspect with their testimony, one sentence per list item.
 * Every sentence keeps its id in the DOM (data-statement-id). When `flaggable` is on, each sentence
 * gets a Flag button that only emits the sentence id, and sentences the player already proved
 * contradicted carry a brass marker. Under the open sentence it shows the flag form and forwards the
 * form's inputs and outputs: the page owns the request. This panel makes no request.
 */
@Component({
  selector: 'app-statements-panel',
  imports: [FlagFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './statements-panel.component.html',
  styleUrl: './statements-panel.component.scss',
})
export class StatementsPanelComponent {
  readonly suspects = input.required<Suspect[]>();
  /** Show a Flag button on every sentence. Off for the author and for a solved case. */
  readonly flaggable = input(false);
  /** Ids of the sentences the server confirmed as contradicted (from my-flags). They get the brass marker. */
  readonly foundIds = input<ReadonlySet<number>>(new Set());
  /** The sentence whose flag form is open, so its button can say so to screen readers. */
  readonly openId = input<number | null>(null);
  /** Show a Pin button on every sentence (the private case board is open). */
  readonly pinnable = input(false);
  /** Ids of the sentences pinned on the board: their Pin button is pressed. */
  readonly pinnedIds = input<ReadonlySet<number>>(new Set());

  // Handed to the flag form under the open sentence.
  readonly evidence = input<Evidence[]>([]);
  readonly submitting = input(false);
  readonly wrongFlagsLeft = input<number | null>(null);
  readonly notice = input<FlagNotice | null>(null);

  /** The player pressed Pin on one sentence (its id): pin it, or unpin it if it is pinned. */
  readonly pinToggled = output<number>();
  /** The player pressed Flag on one sentence (its id). */
  readonly flagRequested = output<number>();
  /** The form under the open sentence sent a pair (statement id + evidence id). */
  readonly flagSent = output<FlagRequest>();
  /** The form under the open sentence was cancelled. */
  readonly flagClosed = output<void>();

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
