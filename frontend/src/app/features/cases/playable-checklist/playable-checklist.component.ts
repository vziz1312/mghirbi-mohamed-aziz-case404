import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MIN_EVIDENCE, MIN_SUSPECTS } from '../../../core/models/case-file.model';

type RowState = 'done' | 'missing' | 'checking';

interface Row {
  state: RowState;
  label: string;
}

/** The mark of each state. The shape differs, so the state never depends on colour alone. */
const GLYPHS: Record<RowState, string> = { done: '✓', missing: '✕', checking: '…' };

/**
 * Reusable: what a case still needs before players can accuse, one row per condition of the backend
 * PlayableRule. It only shows what the page gives it and makes no request.
 */
@Component({
  selector: 'app-playable-checklist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './playable-checklist.component.html',
  styleUrl: './playable-checklist.component.scss',
})
export class PlayableChecklistComponent {
  /** null = the lists of this case have not loaded yet. */
  readonly suspectCount = input.required<number | null>();
  readonly evidenceCount = input.required<number | null>();
  /** null = the solution has not loaded yet. */
  readonly solutionSaved = input.required<boolean | null>();
  /** The playable flag sent by the server. */
  readonly playable = input.required<boolean>();

  protected readonly glyphs = GLYPHS;

  protected readonly rows = computed<Row[]>(() => {
    const suspects = this.suspectCount();
    const evidence = this.evidenceCount();
    const solution = this.solutionSaved();
    // Until both lists are here, no row claims anything: not even the solution one
    const listsLoaded = suspects !== null && evidence !== null;
    const state = (done: boolean): RowState => (!listsLoaded ? 'checking' : done ? 'done' : 'missing');
    const added = (count: number | null) => (listsLoaded ? ` (${count} added)` : '');

    return [
      { state: state((suspects ?? 0) >= MIN_SUSPECTS), label: `${MIN_SUSPECTS}+ suspects${added(suspects)}` },
      { state: state((evidence ?? 0) >= MIN_EVIDENCE), label: `${MIN_EVIDENCE}+ evidence items${added(evidence)}` },
      { state: solution === null ? 'checking' : state(solution), label: 'Solution saved' },
    ];
  });

  /**
   * "Playable" needs both: the server says so AND every row is done. Right after a delete the server
   * flag can be one answer behind, and the panel must not contradict itself.
   */
  protected readonly ready = computed(() => this.playable() && this.rows().every((row) => row.state === 'done'));
}
