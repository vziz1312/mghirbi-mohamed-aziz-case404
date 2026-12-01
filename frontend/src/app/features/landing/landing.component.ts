import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LandingFooterComponent } from './landing-footer/landing-footer.component';
import { LandingHeaderComponent } from './landing-header/landing-header.component';
import { LandingHeroComponent } from './landing-hero/landing-hero.component';
import { LandingHowItWorksComponent } from './landing-how-it-works/landing-how-it-works.component';
import { LandingRecordComponent } from './landing-record/landing-record.component';
import { LandingWriteYourOwnComponent } from './landing-write-your-own/landing-write-your-own.component';

/**
 * The opening page ('/'). It only assembles its sections; each section is its own component.
 * It brings its own header, so AppComponent hides the app header on this route.
 * The landing palette and the page gutter are defined on this host (see the scss), not on :root.
 */
@Component({
  selector: 'app-landing',
  imports: [
    LandingHeaderComponent,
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
