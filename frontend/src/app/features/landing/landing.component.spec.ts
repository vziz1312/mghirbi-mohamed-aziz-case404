import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LandingComponent } from './landing.component';

describe('LandingComponent', () => {
  let fixture: ComponentFixture<LandingComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: signal(false), currentUser: signal(null), logout: () => {} } },
      ],
    });
    fixture = TestBed.createComponent(LandingComponent);
    fixture.detectChanges();
  });

  it('puts its own header first, the sections inside one main landmark, and the footer last', () => {
    const children = Array.from(el().children).map((c) => c.tagName.toLowerCase());
    const sections = Array.from(el().querySelectorAll('main > *')).map((c) => c.tagName.toLowerCase());

    expect(children).toEqual(['app-landing-header', 'main', 'app-landing-footer']);
    expect(sections).toEqual([
      'app-landing-hero',
      'app-landing-how-it-works',
      'app-landing-write-your-own',
      'app-landing-record',
    ]);
  });

  it('has a single h1, then one h2 per section, in the order of the design', () => {
    expect(el().querySelectorAll('h1').length).toBe(1);
    expect(Array.from(el().querySelectorAll('h2')).map((h) => h.textContent?.trim())).toEqual([
      'HOW A CASE WORKS',
      'WRITE YOUR OWN',
      'YOUR RECORD',
    ]);
  });
});
