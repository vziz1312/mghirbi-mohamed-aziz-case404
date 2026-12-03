import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardHeroComponent } from './dashboard-hero.component';

describe('DashboardHeroComponent', () => {
  function render(inputs: { signedIn?: boolean; returning?: boolean } = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(DashboardHeroComponent);
    fixture.componentRef.setInput('weekday', 'Thursday');
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      title: el.querySelector('h1')?.textContent?.trim(),
      label: el.querySelector('.label')?.textContent?.trim(),
      links: Array.from(el.querySelectorAll('a')),
    };
  }

  it('shows a signed-out visitor the bureau overview', () => {
    const view = render();

    expect(view.title).toBe('The desk, at a glance.');
    expect(view.label).toBe('Bureau overview · Thursday');
  });

  it('welcomes a new user without saying "back"', () => {
    const view = render({ signedIn: true });

    expect(view.title).toBe('Welcome, detective.');
    expect(view.label).toBe('Your desk · Thursday');
  });

  it('welcomes a returning user back', () => {
    expect(render({ signedIn: true, returning: true }).title).toBe('Welcome back, detective.');
  });

  it('links to the archive and to a new case, with no red button', () => {
    const { links } = render();

    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/cases', '/cases/new']);
    expect(links.some((a) => a.classList.contains('danger'))).toBe(false);
  });
});
