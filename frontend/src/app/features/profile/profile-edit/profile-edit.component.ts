import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { initialOf } from '../../../core/models/avatar';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AvatarPickerComponent } from '../../../shared/components/avatar-picker/avatar-picker.component';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';
import { displayNameChars } from '../../../shared/validators/custom-validators';

/** The longest display name. Same number as the backend @Size on UpdateProfileRequest. */
const DISPLAY_NAME_MAX = 40;

/**
 * /profile/edit (behind authGuard): the display name and the avatar of the logged-in user. Nothing else
 * can be edited here, and the page never sends an id: the server reads the user from the token.
 * The form starts from the current user; a successful save refreshes the user signal in AuthService
 * (the header changes at once) and goes back to /profile.
 */
@Component({
  selector: 'app-profile-edit',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent, AvatarPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-edit.component.html',
  styleUrl: './profile-edit.component.scss',
})
export class ProfileEditComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly max = DISPLAY_NAME_MAX;
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly user = this.auth.currentUser();

  // Empty is allowed on purpose: it removes the display name. The length counts what is typed, like the server.
  protected readonly form = this.fb.group({
    displayName: [this.user?.displayName ?? '', [Validators.maxLength(DISPLAY_NAME_MAX), displayNameChars]],
    avatar: this.fb.control<string | null>(this.user?.avatar ?? null),
  });

  /** The letter of the "Initial" option: from the name being typed, else from the username. */
  protected initial(): string {
    return initialOf(this.form.controls.displayName.value) || initialOf(this.user?.username);
  }

  protected chooseAvatar(key: string | null): void {
    this.form.controls.avatar.setValue(key);
    this.form.controls.avatar.markAsDirty();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const { displayName, avatar } = this.form.getRawValue();
    const trimmed = displayName.trim();
    // An empty name is sent as null: "no display name"
    this.auth.updateProfile({ displayName: trimmed === '' ? null : trimmed, avatar }).subscribe({
      next: () => this.router.navigateByUrl('/profile'),
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.submitting.set(false);
      },
    });
  }
}
