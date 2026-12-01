import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingFooterComponent } from './landing-footer.component';

describe('LandingFooterComponent', () => {
  let fixture: ComponentFixture<LandingFooterComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LandingFooterComponent);
    fixture.detectChanges();
  });

  it('is a footer landmark with the wordmark, the slash as its own element, and the stack line', () => {
    expect(el().querySelector('footer')).not.toBeNull();
    expect(el().querySelector('.wordmark')?.textContent).toBe('CASE/404');
    expect(el().querySelector('.wordmark .slash')?.textContent).toBe('/');
    expect(el().querySelector('.stack')?.textContent?.trim()).toBe('Built with Angular, Spring Boot and PostgreSQL.');
  });
});
