import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { LogoComponent } from '../shared/components/logo/logo.component';
import { AccountMenuComponent } from './account-menu/account-menu.component';

/**
 * Is this page part of the "Cases" section? /cases and every page of one case (/cases/7, /cases/7/manage...),
 * but not /cases/new: that one is the "Create" page. Query and fragment are ignored.
 */
export function isCasesSection(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  return path === '/cases' || (path.startsWith('/cases/') && path !== '/cases/new');
}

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

  /**
   * Is the "Cases" link in its section? It only draws the underline (class "section"). It is NOT aria-current:
   * on /cases/7 the current page is the case, not the list, so aria-current stays exact-match.
   * The start value is the router url, because the first navigation has not ended when the header is created.
   */
  protected readonly inCases = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => isCasesSection(event.urlAfterRedirects)),
    ),
    { initialValue: isCasesSection(this.router.url) },
  );

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
