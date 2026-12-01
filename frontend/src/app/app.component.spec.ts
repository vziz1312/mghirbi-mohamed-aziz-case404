import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { AuthService } from './core/services/auth.service';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'cases', children: [] },
        ]),
        // the header needs these two members of AuthService
        { provide: AuthService, useValue: { isLoggedIn: signal(false), currentUser: signal(null) } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AppComponent);
  });

  it('shows the same header on every page, the landing page ("/") included', async () => {
    for (const url of ['/', '/cases', '/']) {
      await router.navigateByUrl(url);
      fixture.detectChanges();

      expect(el().querySelectorAll('app-header').length).toBe(1);
    }
  });

  it('has the header first and then the one <main> that holds the routed page', async () => {
    await router.navigateByUrl('/cases');
    fixture.detectChanges();

    const header = el().querySelector('app-header') as HTMLElement;
    const main = el().querySelector('main') as HTMLElement;
    expect(el().querySelectorAll('main').length).toBe(1);
    expect(header.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main.contains(header)).toBe(false);
  });
});
