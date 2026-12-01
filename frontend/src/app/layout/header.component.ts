import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { LogoComponent } from '../shared/components/logo/logo.component';
import { AccountMenuComponent } from './account-menu/account-menu.component';

/**
 * The header of every page, the landing page included (AppComponent shows it above the routed page).
 * Logo and wordmark on the left, three links and the account area on the right. It wraps on narrow screens.
 * The account area has three states: user known = avatar menu (Profile is in that menu, not in the nav);
 * no token = "Sign in"; token but user not loaded yet (the /me call is pending) = nothing, so "Sign in" does not flash.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, LogoComponent, AccountMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  /**
   * A link is "active" only on exactly its own page. Without this, /cases would also be active on /cases/new
   * and two links would say aria-current="page" at once.
   */
  protected readonly exact = { exact: true };

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
