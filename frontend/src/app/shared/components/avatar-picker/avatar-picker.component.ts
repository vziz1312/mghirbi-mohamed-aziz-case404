import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AVATAR_PRESETS } from '../../../core/models/avatar';
import { AvatarComponent } from '../avatar/avatar.component';

/**
 * Chooses one avatar out of the fixed set, or "Initial" (null). It is a group of real radio buttons inside a
 * fieldset with a legend, so the browser already gives the keyboard behaviour: Tab enters the group, the
 * arrow keys move the choice, a screen reader announces "Magnifier, radio button, 3 of 9".
 * It does not know the form: the parent gives `selected` and listens to (selectedChange).
 */
@Component({
  selector: 'app-avatar-picker',
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar-picker.component.html',
  styleUrl: './avatar-picker.component.scss',
})
export class AvatarPickerComponent {
  /** Key of the chosen preset, or null for the initial. */
  readonly selected = input<string | null>(null);
  /** The letter drawn in the "Initial" option. */
  readonly initial = input('');
  /** Radios of one group share a name. Give another one if two pickers are ever on the same page. */
  readonly name = input('avatar');
  readonly selectedChange = output<string | null>();

  protected readonly presets = AVATAR_PRESETS;

  protected pick(key: string | null): void {
    this.selectedChange.emit(key);
  }
}
