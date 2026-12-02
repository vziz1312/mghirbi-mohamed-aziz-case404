import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  function setup(register = vi.fn()) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { register } }],
    });
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const type = (name: string, value: string) => {
      const input = el.querySelector(`input[formControlName="${name}"]`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const fill = (username = 'holmes', email = 'holmes@example.com', password = 'elementary-1887') => {
      type('username', username);
      type('email', email);
      type('password', password);
    };
    const submit = () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { el, register, fill, submit };
  }

  it('has one h1, the three fields with their hints, and a link back to sign in', () => {
    const { el } = setup();
    const labels = Array.from(el.querySelectorAll('label .label'), (l) => l.textContent?.replace('*', '').trim());
    const hints = Array.from(el.querySelectorAll('.hint'), (h) => h.textContent?.trim());

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Create an account');
    expect(el.querySelector('main')).toBeNull();
    expect(labels).toEqual(['Username', 'Email', 'Password']);
    expect(hints).toEqual([
      '3 to 50 characters: letters, digits, dots, dashes, underscores.',
      '8 to 72 characters.',
    ]);
    expect(el.querySelectorAll('.req').length).toBe(3);
    expect(el.querySelector('.switch a')?.getAttribute('href')).toBe('/login');
  });

  it('does not call the API when the fields are empty, and says they are required', () => {
    const { el, register, submit } = setup();

    submit();

    expect(register).not.toHaveBeenCalled();
    expect(el.querySelectorAll('.error[role="alert"]').length).toBe(3);
    expect(el.textContent).toContain('This field is required.');
  });

  it('does not call the API with a bad username, email or short password, and says why', () => {
    const { el, register, fill, submit } = setup();

    fill('sher lock', 'not-an-email', 'short');
    submit();

    expect(register).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Letters, digits, dots, dashes and underscores only.');
    expect(el.textContent).toContain('Enter a valid email address.');
    expect(el.textContent).toContain('At least 8 characters.');
  });

  it('sends the three values and goes to the dashboard on success', () => {
    const { register, fill, submit } = setup(vi.fn().mockReturnValue(of({})));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    fill();
    submit();

    expect(register).toHaveBeenCalledWith({
      username: 'holmes',
      email: 'holmes@example.com',
      password: 'elementary-1887',
    });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('shows the API error in the red strip when the registration fails', () => {
    const failure = new HttpErrorResponse({ status: 409, error: { detail: 'Username already used.' } });
    const { el, fill, submit } = setup(vi.fn().mockReturnValue(throwError(() => failure)));

    fill();
    submit();

    expect(el.querySelector('.notice.error')?.textContent).toContain('Username already used.');
  });
});
