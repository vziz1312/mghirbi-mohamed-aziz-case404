import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AccountMenuComponent } from '../../../layout/account-menu/account-menu.component';
import { LogoComponent } from '../../../shared/components/logo/logo.component';

/**
 * Header of the landing page: logo and wordmark on the left, links on the right. It wraps on narrow screens.
 * The right end has the same three states as the app header: user known = avatar menu, no token = "Sign in",
 * token but user not loaded yet (the /me call is pending) = nothing, so "Sign in" does not flash.
 */
@Component({
  selector: 'app-landing-header',
  imports: [RouterLink, LogoComponent, AccountMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-header.component.html',
  styleUrl: './landing-header.component.scss',
})
export class LandingHeaderComponent {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
