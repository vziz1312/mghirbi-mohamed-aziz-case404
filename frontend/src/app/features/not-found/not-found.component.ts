import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <span class="label">Error 404</span>
      <h1>This file is missing from the archive.</h1>
      <p class="muted" style="margin: 1rem 0 2rem">The page you asked for does not exist.</p>
      <a class="btn" routerLink="/dashboard">Back to overview</a>
    </section>
  `,
})
export class NotFoundComponent {}
