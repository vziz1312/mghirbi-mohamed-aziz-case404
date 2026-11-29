import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/** Stand-in for /cases/:id/investigate. The real investigation room replaces it in the next step. */
@Component({
  selector: 'app-investigation',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './investigation.component.html',
  styleUrl: './investigation.component.scss',
})
export class InvestigationComponent {
  protected readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
}
