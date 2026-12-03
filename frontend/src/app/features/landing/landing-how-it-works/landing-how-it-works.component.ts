import { ChangeDetectionStrategy, Component } from '@angular/core';

/** One step of "How a case works". The number is shown as text, so it is written here as a string ("01"). */
interface Step {
  number: string;
  title: string;
  text: string;
}

/** The four steps of playing a case, in order. The copy comes from the design file. */
@Component({
  selector: 'app-landing-how-it-works',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-how-it-works.component.html',
  styleUrl: './landing-how-it-works.component.scss',
})
export class LandingHowItWorksComponent {
  protected readonly steps: readonly Step[] = [
    { number: '01', title: 'Read the file', text: 'Suspects, their statements and the scene, laid out like a real case file.' },
    { number: '02', title: 'Examine the evidence', text: 'Documents and photos, each one a possible lie waiting to be caught.' },
    { number: '03', title: 'Pin it to the wall', text: 'Drag notes onto your private board and tie clues together with red string.' },
    // 3 = AccusationService.MAX_ATTEMPTS in the backend, so "a few" is true
    { number: '04', title: 'Name the culprit', text: 'Present the evidence, then accuse. You only get a few attempts.' },
  ];
}
