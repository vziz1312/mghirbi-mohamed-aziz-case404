import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './layout/header.component';

/** Root of the app: the header on top (on every page, the landing page included), the routed page below. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="app">
      <app-header />
      <main>
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppComponent {}
