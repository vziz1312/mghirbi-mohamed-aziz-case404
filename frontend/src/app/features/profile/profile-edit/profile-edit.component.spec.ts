import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { User } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { ProfileEditComponent } from './profile-edit.component';

const nora: User = {
  id: 10,
  username: 'nora',
  email: 'nora@baker-street.uk',
  role: 'USER',
  createdAt: '2026-11-01T10:00:00Z',
  displayName: null,
  avatar: null,
};

describe('ProfileEditComponent', () => {
  function setup(user: User = nora, updateProfile = vi.fn().mockReturnValue(of(user))) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal<User | null>(user), updateProfile } },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProfileEditComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const nameInput = () => el.querySelector('input[formControlName="displayName"]') as HTMLInputElement;
    const typeName = (value: string) => {
      nameInput().value = value;
      nameInput().dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const radios = () => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    const choose = (key: string) => {
      radios().find((r) => r.value === key)!.click();
      fixture.detectChanges();
    };
    const submit = () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { fixture, el, updateProfile, navigate, nameInput, typeName, radios, choose, submit };
  }

  it('starts from the current user: their display name and avatar', () => {
    const { nameInput, radios } = setup({ ...nora, displayName: 'Nora Vale', avatar: 'quill' });

    expect(nameInput().value).toBe('Nora Vale');
    expect(radios().find((r) => r.checked)?.value).toBe('quill');
  });

  it('starts empty, on the Initial option, for a user with no profile choices', () => {
    const { nameInput, radios } = setup();

    expect(nameInput().value).toBe('');
    expect(radios()[0].checked).toBe(true);
  });

  it('sends the trimmed name and the chosen avatar, then goes back to /profile', () => {
    const { updateProfile, navigate, typeName, choose, submit } = setup();

    typeName('  Nora Vale  ');
    choose('magnifier');
    submit();

    expect(updateProfile).toHaveBeenCalledWith({ displayName: 'Nora Vale', avatar: 'magnifier' });
    expect(navigate).toHaveBeenCalledWith('/profile');
  });

  it('sends null for an emptied name (it removes the display name) and for the Initial option', () => {
    const { updateProfile, typeName, radios, fixture, submit } = setup({ ...nora, displayName: 'Old name', avatar: 'stamp' });

    typeName('');
    radios()[0].click();   // the Initial option comes first
    fixture.detectChanges();
    submit();

    expect(updateProfile).toHaveBeenCalledWith({ displayName: null, avatar: null });
  });

  it('turns a name of only spaces into null', () => {
    const { updateProfile, typeName, submit } = setup();

    typeName('     ');
    submit();

    expect(updateProfile).toHaveBeenCalledWith({ displayName: null, avatar: null });
  });

  it('accepts exactly 40 characters', () => {
    const { updateProfile, typeName, submit } = setup();

    typeName('a'.repeat(40));
    submit();

    expect(updateProfile).toHaveBeenCalledWith({ displayName: 'a'.repeat(40), avatar: null });
  });

  it('refuses 41 characters: no request, and the message says at most 40', () => {
    const { el, updateProfile, typeName, submit } = setup();

    typeName('a'.repeat(41));
    submit();

    expect(updateProfile).not.toHaveBeenCalled();
    expect(el.querySelector('.error')?.textContent).toContain('At most 40 characters.');
  });

  it('refuses control and invisible characters: no request, and the message says why', () => {
    const { el, updateProfile, typeName, submit } = setup();

    typeName('Nora' + String.fromCharCode(0x200b) + 'Vale');   // a zero-width space
    submit();

    expect(updateProfile).not.toHaveBeenCalled();
    expect(el.querySelector('.error')?.textContent).toContain('No control or invisible characters.');
  });

  it('shows the Initial option with the first letter of the name being typed, else of the username', () => {
    const { el, typeName } = setup();
    const initialTile = () => el.querySelector('.tile .initial')?.textContent?.trim();

    expect(initialTile()).toBe('N');   // from the username "nora"
    typeName('zoe');
    expect(initialTile()).toBe('Z');
  });

  it('shows the message of the server in the red strip on a 400, and lets the user try again', () => {
    const failure = new HttpErrorResponse({
      status: 400,
      error: { detail: 'Validation failed', errors: { avatar: 'Unknown avatar' } },
    });
    const { el, navigate, submit } = setup(nora, vi.fn().mockReturnValue(throwError(() => failure)));

    submit();

    expect(el.querySelector('.notice.error')?.textContent).toContain('avatar: Unknown avatar');
    expect(navigate).not.toHaveBeenCalled();
    expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says the API is unreachable when there is no answer at all', () => {
    const failure = new HttpErrorResponse({ status: 0 });
    const { el, submit } = setup(nora, vi.fn().mockReturnValue(throwError(() => failure)));

    submit();

    expect(el.querySelector('.notice.error')?.textContent).toContain('Cannot reach the archive server');
  });

  it('has a Cancel link back to /profile', () => {
    const { el } = setup();

    expect(el.querySelector('a.btn')?.getAttribute('href')).toBe('/profile');
  });
});
