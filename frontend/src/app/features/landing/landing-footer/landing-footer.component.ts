import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Footer of the landing page: the wordmark and the stack the project is built with. */
@Component({
  selector: 'app-landing-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-footer.component.html',
  styleUrl: './landing-footer.component.scss',
})
export class LandingFooterComponent {}
