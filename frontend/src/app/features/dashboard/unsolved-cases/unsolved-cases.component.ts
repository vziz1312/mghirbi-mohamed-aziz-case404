import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { DifficultyTagComponent } from '../../../shared/components/difficulty-tag/difficulty-tag.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

/**
 * Reusable: a short list of cases to play. The page chooses the cases (see dashboard-data.ts);
 * this component only displays them and makes no request.
 */
@Component({
  selector: 'app-unsolved-cases',
  imports: [RouterLink, CaseRefPipe, DifficultyTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './unsolved-cases.component.html',
  styleUrl: './unsolved-cases.component.scss',
})
export class UnsolvedCasesComponent {
  readonly cases = input.required<CaseFile[]>();
  /** Signed out we do not know what is solved, so the heading does not claim it. */
  readonly signedIn = input(false);
  /** Whether there is any case this person could play: it picks the right empty message. */
  readonly anyOpen = input(false);
}
