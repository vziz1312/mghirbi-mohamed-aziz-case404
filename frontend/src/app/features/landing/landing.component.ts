import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LandingFooterComponent } from './landing-footer/landing-footer.component';
import { LandingHeroComponent } from './landing-hero/landing-hero.component';
import { LandingHowItWorksComponent } from './landing-how-it-works/landing-how-it-works.component';
import { LandingRecordComponent } from './landing-record/landing-record.component';
import { LandingWriteYourOwnComponent } from './landing-write-your-own/landing-write-your-own.component';

/**
 * The opening page ('/'). It only assembles its sections; each section is its own component.
 * The shared header and the one <main> landmark come from AppComponent, so this page has neither.
 * Its palette names (--l-*) are aliases of the :root tokens (see the scss).
 */
@Component({
  selector: 'app-landing',
  imports: [
    LandingHeroComponent,
    LandingHowItWorksComponent,
    LandingWriteYourOwnComponent,
    LandingRecordComponent,
    LandingFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
})
export class LandingComponent {}
