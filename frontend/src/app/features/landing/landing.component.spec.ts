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

  it('puts its own header first, then the hero inside one main landmark', () => {
    const children = Array.from(el().children).map((c) => c.tagName.toLowerCase());

    expect(children).toEqual(['app-landing-header', 'main']);
    expect(el().querySelector('main app-landing-hero')).not.toBeNull();
  });

  it('has a single h1 on the page', () => {
    expect(el().querySelectorAll('h1').length).toBe(1);
  });
});
