import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, signal } from '@angular/core';

/**
 * Reusable: private notes in a textarea, kept in this browser's localStorage under
 * "case404.notes.<username>.<caseId>". They are never sent to the API, so nobody else sees them.
 * localStorage can throw (private window, blocked data), so every access is in try/catch.
 */
@Component({
  selector: 'app-case-notes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-notes.component.html',
  styleUrl: './case-notes.component.scss',
})
export class CaseNotesComponent {
  readonly username = input.required<string>();
  readonly caseId = input.required<number>();

  protected readonly storageKey = computed(() => `case404.notes.${this.username()}.${this.caseId()}`);

  /** Starts from what is stored, and is read again if the user or the case changes. */
  protected readonly text = linkedSignal(() => this.read(this.storageKey()));

  /** True when the browser refused to save, so the player knows the notes will not survive a reload. */
  protected readonly saveFailed = signal(false);

  protected onInput(value: string): void {
    this.text.set(value);
    try {
      localStorage.setItem(this.storageKey(), value);
      this.saveFailed.set(false);
    } catch {
      this.saveFailed.set(true);
    }
  }

  private read(key: string): string {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  }
}
