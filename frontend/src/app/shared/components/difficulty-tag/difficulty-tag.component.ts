import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Difficulty } from '../../../core/models/case-file.model';

/** Reusable: shows the difficulty of a case as a small neutral tag (red is kept for attention). */
@Component({
  selector: 'app-difficulty-tag',
  imports: [TitleCasePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './difficulty-tag.component.html',
  styleUrl: './difficulty-tag.component.scss',
})
export class DifficultyTagComponent {
  /** Input from the parent template: <app-difficulty-tag [difficulty]="case.difficulty" /> */
  readonly difficulty = input.required<Difficulty>();
  /** Colours by level (brass, or red for hard). Only the catalog asks for it; elsewhere the tag stays neutral. */
  readonly toned = input(false);
}
