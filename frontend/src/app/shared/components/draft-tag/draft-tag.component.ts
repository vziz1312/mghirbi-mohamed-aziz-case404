import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Reusable: marks a case that is not playable yet (no solution, or fewer than 2 suspects / 2 evidence).
 * It has no inputs: the parent decides when to show it, with @if (!case.playable).
 */
@Component({
  selector: 'app-draft-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './draft-tag.component.html',
  styleUrl: './draft-tag.component.scss',
})
export class DraftTagComponent {}
