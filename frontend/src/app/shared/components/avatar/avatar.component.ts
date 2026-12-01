import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { avatarByKey } from '../../../core/models/avatar';

/**
 * A round-cornered badge that shows a preset glyph, or the initial when there is no glyph (or the key is
 * unknown). It is decorative (aria-hidden): the parent gives the accessible name.
 * The glyph is drawn from path strings with [attr.d], never from HTML, so nothing from the API can inject markup.
 */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.scss',
})
export class AvatarComponent {
  /** Key of a preset (see core/models/avatar.ts). Null, undefined or unknown = show the initial. */
  readonly glyph = input<string | null | undefined>(null);
  /** The letter shown when there is no glyph. */
  readonly initial = input('');

  protected readonly preset = computed(() => avatarByKey(this.glyph()));
}
