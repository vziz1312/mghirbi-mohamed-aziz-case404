import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Difficulty } from '../../../core/models/case-file.model';

/** One chip of the catalog: everything, one difficulty, or the player's own solved / not solved. */
export type CatalogChip = 'ALL' | Difficulty | 'NOT_SOLVED' | 'SOLVED';

interface Chip {
  value: CatalogChip;
  label: string;
}

const PUBLIC_CHIPS: Chip[] = [
  { value: 'ALL', label: 'All' },
  { value: 'EASY', label: 'Easy' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HARD', label: 'Hard' },
];

/** These two need to know what the signed-in player solved. */
const PLAYER_CHIPS: Chip[] = [
  { value: 'NOT_SOLVED', label: 'Not solved' },
  { value: 'SOLVED', label: 'Solved' },
];

/** Reusable: the row of filter chips. It filters nothing itself: it only says which chip was pressed. */
@Component({
  selector: 'app-catalog-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-filters.component.html',
  styleUrl: './catalog-filters.component.scss',
})
export class CatalogFiltersComponent {
  /** The chip that is on. The parent owns this value. */
  readonly active = input.required<CatalogChip>();
  /** True only when the parent really knows which cases the player solved. */
  readonly showSolved = input(false);
  /** The user pressed a chip. */
  readonly chosen = output<CatalogChip>();

  protected readonly chips = computed(() => (this.showSolved() ? [...PUBLIC_CHIPS, ...PLAYER_CHIPS] : PUBLIC_CHIPS));
}
