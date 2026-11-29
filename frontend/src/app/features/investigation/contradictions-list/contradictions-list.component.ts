import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Evidence } from '../../../core/models/evidence.model';
import { MAX_WRONG_FLAGS, MyFlags } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { LoadState } from '../../../core/utils/load-state';

/** One line of the list: the found pair, with the words resolved from the case material. */
interface FoundLine {
  key: string;
  speaker: string | null;
  statementText: string | null;
  statementId: number;
  evidenceCode: string | null;
  evidenceName: string | null;
  evidenceId: number;
}

/**
 * Reusable: the "Contradictions found" list. The page gives it the LoadState of GET my-flags and
 * the suspects and evidence to look the ids up; it makes no request. It only ever shows pairs the
 * server confirmed, so there is nothing hidden here to leak.
 */
@Component({
  selector: 'app-contradictions-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contradictions-list.component.html',
  styleUrl: './contradictions-list.component.scss',
})
export class ContradictionsListComponent {
  readonly state = input.required<LoadState<MyFlags>>();
  readonly suspects = input<Suspect[]>([]);
  readonly evidence = input<Evidence[]>([]);

  /** The player pressed "Try again" after a failed load. */
  readonly retry = output<void>();

  protected readonly maxWrongFlags = MAX_WRONG_FLAGS;

  /** Found pairs in the order the server sent them (oldest first), words looked up by id. */
  protected readonly lines = computed<FoundLine[]>(() => {
    const state = this.state();
    if (state.status !== 'ready') {
      return [];
    }
    const statements = new Map(
      this.suspects().flatMap((suspect) => suspect.statements.map((s) => [s.id, { text: s.text, speaker: suspect.name }] as const)),
    );
    const exhibits = new Map(this.evidence().map((e) => [e.id, e] as const));
    return state.data.found.map((pair) => ({
      key: `${pair.statementId}-${pair.evidenceId}`,
      statementId: pair.statementId,
      evidenceId: pair.evidenceId,
      speaker: statements.get(pair.statementId)?.speaker ?? null,
      statementText: statements.get(pair.statementId)?.text ?? null,
      evidenceCode: exhibits.get(pair.evidenceId)?.code ?? null,
      evidenceName: exhibits.get(pair.evidenceId)?.name ?? null,
    }));
  });
}
