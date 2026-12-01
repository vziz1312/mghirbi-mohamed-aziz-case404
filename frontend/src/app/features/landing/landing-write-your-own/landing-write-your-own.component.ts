import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * "Write your own" section: what authoring a case means, and the three things a case needs to be playable.
 * The three items mirror the backend rule (PlayableRule: at least 2 suspects, at least 2 evidence items,
 * a saved solution). If that rule changes, change this list too.
 */
@Component({
  selector: 'app-landing-write-your-own',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-write-your-own.component.html',
  styleUrl: './landing-write-your-own.component.scss',
})
export class LandingWriteYourOwnComponent {
  protected readonly requirements = ['At least two suspects', 'At least two pieces of evidence', 'A saved solution'];
}
