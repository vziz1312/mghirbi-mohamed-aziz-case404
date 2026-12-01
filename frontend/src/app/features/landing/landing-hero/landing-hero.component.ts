import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingWallComponent } from '../landing-wall/landing-wall.component';

/**
 * First screen of the landing page: the pitch and two calls to action on the left, the wall drawing on the right.
 * "Create a case" goes to /cases/new, which is behind authGuard: a visitor who is not signed in is sent to
 * /login?returnUrl=/cases/new and comes back after signing in, so no extra guard is needed here.
 */
@Component({
  selector: 'app-landing-hero',
  imports: [RouterLink, LandingWallComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-hero.component.html',
  styleUrl: './landing-hero.component.scss',
})
export class LandingHeroComponent {}
