import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  function setup(login = vi.fn()) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
    });
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const type = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { fixture, el, login, type, submit };
  }

  it('has the pitch and the form side, with one h1 and no <main> of its own', () => {
    const { el } = setup();

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Welcome back, detective.');
    expect(el.querySelector('main')).toBeNull();
    expect(el.querySelector('.pitch .headline')?.textContent?.trim()).toBe('Every lie leaves a trace.');
    // the pitch comes first in the HTML, the form second: the same order on every screen size
    expect(Array.from(el.querySelectorAll('.auth-layout > div'), (d) => d.className)).toEqual(['pitch', 'entry']);
  });

  it('labels the fields Username and Password, and never mentions email or a forgotten password', () => {
    const { el } = setup();
    const labels = Array.from(el.querySelectorAll('label .label'), (l) => l.textContent?.replace('*', '').trim());

    expect(labels).toEqual(['Username', 'Password']);
    expect(el.textContent?.toLowerCase()).not.toContain('email');
    expect(el.textContent?.toLowerCase()).not.toContain('forgot');
  });

  it('links to the register page', () => {
    const { el } = setup();
    const link = el.querySelector('.switch a');

    expect(link?.textContent?.trim()).toBe('Create an account');
    expect(link?.getAttribute('href')).toBe('/register');
  });

  it('does not call the API when the fields are empty, and says they are required', () => {
    const { el, login, submit } = setup();

    submit();

    expect(login).not.toHaveBeenCalled();
    expect(el.textContent).toContain('This field is required.');
  });

  it('sends the credentials and goes to the dashboard on success', () => {
    const { login, type, submit } = setup(vi.fn().mockReturnValue(of({})));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    type('input[formControlName="username"]', 'holmes');
    type('input[formControlName="password"]', 'elementary-1887');
    submit();

    expect(login).toHaveBeenCalledWith({ username: 'holmes', password: 'elementary-1887' });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('shows the API error in the red strip when the login fails', () => {
    const failure = new HttpErrorResponse({ status: 401, error: { detail: 'Wrong username or password.' } });
    const { el, type, submit } = setup(vi.fn().mockReturnValue(throwError(() => failure)));

    type('input[formControlName="username"]', 'holmes');
    type('input[formControlName="password"]', 'wrong-password');
    submit();

    expect(el.querySelector('.notice.error')?.textContent).toContain('Wrong username or password.');
  });
});
