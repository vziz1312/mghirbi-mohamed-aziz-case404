import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/** The 404 page, for an unknown URL and for /not-found (where the guards send a missing case). */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
})
export class NotFoundComponent {
  private readonly auth = inject(AuthService);

  /** Where "Back to the desk" goes: the dashboard when signed in, else the landing page. */
  protected readonly home = computed(() => (this.auth.isLoggedIn() ? '/dashboard' : '/'));
}
