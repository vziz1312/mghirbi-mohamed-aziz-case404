import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { initialOf } from '../../core/models/avatar';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';

/**
 * The avatar button of the header and the menu it opens (a "disclosure": a button that shows or hides a list).
 * It does not know about AuthService: the parent gives the username (and the optional display name and avatar)
 * and listens to (loggedOut). The button shows the chosen glyph, else the initial; its accessible name uses the
 * display name when there is one.
 * The menu closes on: Escape (focus goes back to the button), a click outside, a click on an item,
 * a route change, and when the keyboard focus leaves the component.
 */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account-menu.component.html',
  styleUrl: './account-menu.component.scss',
  host: {
    '(keydown.escape)': 'onEscape()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class AccountMenuComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  readonly username = input.required<string>();
  /** Optional name chosen on /profile/edit. When set, it is the name shown and spoken instead of the username. */
  readonly displayName = input<string | null | undefined>(null);
  /** Key of a preset glyph (see core/models/avatar.ts). Null or unknown = the initial is shown. */
  readonly avatar = input<string | null | undefined>(null);
  /** Fired when the user chooses "Log out". The parent does the real logout. */
  readonly loggedOut = output<void>();

  protected readonly open = signal(false);

  /** The name that stands for the user: the display name if there is one, else the username. */
  protected readonly shownName = computed(() => this.displayName()?.trim() || this.username());

  /** First letter of that name, in capitals. */
  protected readonly initial = computed(() => initialOf(this.shownName()));

  constructor() {
    // The click listener on the document only exists while the menu is open.
    // onCleanup removes it when the menu closes and when the component is destroyed while open.
    effect((onCleanup) => {
      if (!this.open()) {
        return;
      }
      const closeOnOutsideClick = (event: Event) => {
        // The click that opened the menu is still travelling up to the document when this listener is
        // added, so it reaches it too: the "is it inside?" check keeps that click from closing the menu.
        if (!this.host.nativeElement.contains(event.target as Node)) {
          this.open.set(false);
        }
      };
      this.document.addEventListener('click', closeOnOutsideClick);
      onCleanup(() => this.document.removeEventListener('click', closeOnOutsideClick));
    });

    // A page change closes the menu. takeUntilDestroyed stops the subscription with the component.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.close());
  }

  protected toggle(): void {
    this.open.update((isOpen) => !isOpen);
  }

  protected close(): void {
    this.open.set(false);
  }

  protected logOut(): void {
    this.close();
    this.loggedOut.emit();
  }

  protected onEscape(): void {
    if (this.open()) {
      this.close();
      this.trigger().nativeElement.focus();
    }
  }

  /** Tab past the last item (or Shift+Tab before the button): the menu must not stay open behind the focus. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next !== null && !this.host.nativeElement.contains(next)) {
      this.close();
    }
  }
}
