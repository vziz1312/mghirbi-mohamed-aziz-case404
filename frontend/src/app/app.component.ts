import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './layout/header.component';

/** Root of the app: a skip link, the header on every page (the landing page included), and the routed page in <main>. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  /**
   * "Skip to content" moves the focus to <main>. The link has href="#main", but the page has <base href="/">,
   * so the browser would read that as "/#main" and load the landing page: we stop it and move the focus ourselves.
   * (<main> has tabindex="-1" so a script can focus it, but the Tab key does not stop on it.)
   */
  protected skipToContent(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}
