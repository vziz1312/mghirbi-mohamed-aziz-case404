import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Statement, Suspect } from '../../../core/models/suspect.model';

/**
 * Reusable: each suspect with their testimony, one sentence per list item.
 * Every sentence keeps its id in the DOM (data-statement-id) so a later feature can let
 * the player flag one. Pure display: it takes the suspects as an input and makes no request.
 */
@Component({
  selector: 'app-statements-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './statements-panel.component.html',
  styleUrl: './statements-panel.component.scss',
})
export class StatementsPanelComponent {
  readonly suspects = input.required<Suspect[]>();

  /** Sentences in the order they were said, whatever order the API sent them in. */
  protected readonly sorted = computed(() =>
    this.suspects().map((suspect) => ({
      suspect,
      statements: [...suspect.statements].sort((a, b) => a.position - b.position),
    })),
  );

  protected trackStatement(statement: Statement): number {
    return statement.id;
  }
}
