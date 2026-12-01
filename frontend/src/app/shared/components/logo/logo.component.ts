import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * The CASE/404 mark: a stack of nested case folders. The SVG draws with currentColor, so it takes the
 * colour of whatever text it sits in and never hard-codes one.
 * Without a label it is decorative (aria-hidden): the parent link gives the accessible name, like app-avatar.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logo.component.html',
  styleUrl: './logo.component.scss',
})
export class LogoComponent {
  /** Width of the mark as a CSS length. The height follows the viewBox ratio. */
  readonly size = input('52px');
  /** Accessible name. Leave it null when a parent already names the mark. */
  readonly label = input<string | null>(null);

  protected readonly role = computed(() => (this.label() ? 'img' : null));
  protected readonly ariaHidden = computed(() => (this.label() ? null : 'true'));
}
