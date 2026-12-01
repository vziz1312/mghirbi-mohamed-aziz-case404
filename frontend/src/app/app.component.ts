import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { HeaderComponent } from './layout/header.component';

/** True for the opening page: '/' with or without a ?query or #fragment (Location.path() gives '' for the root). */
export function isLandingUrl(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  return path === '' || path === '/';
}

/** Root of the app: the header on top, the routed page below. The landing page brings its own header. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="app">
      @if (!onLanding()) {
        <app-header />
      }
      <main>
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppComponent {
  private readonly router = inject(Router);

  /**
   * Are we on '/'? It updates after every navigation. Before the first navigation ends the router does not
   * know the page yet, so the start value comes from the browser address: no header flash on a reload of /cases.
   */
  protected readonly onLanding = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => isLandingUrl(event.urlAfterRedirects)),
    ),
    { initialValue: isLandingUrl(inject(Location).path()) },
  );
}
