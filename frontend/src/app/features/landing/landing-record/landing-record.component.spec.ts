import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingRecordComponent } from './landing-record.component';

describe('LandingRecordComponent', () => {
  let fixture: ComponentFixture<LandingRecordComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LandingRecordComponent);
    fixture.detectChanges();
  });

  it('has the heading and the sentence of the design', () => {
    expect(el().querySelector('h2')?.textContent?.trim()).toBe('YOUR RECORD');
    expect(el().querySelector('.lead')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Every solved case marks a day on your profile. Keep your own cases in the same place.',
    );
  });

  it('does not promise a streak: the app does not track streaks', () => {
    expect(el().textContent).not.toMatch(/streak/i);
  });

  it('draws 140 squares, each with a level from 0 to 4', () => {
    const cells = Array.from(el().querySelectorAll('.grid .cell'));

    expect(cells.length).toBe(140);
    expect(cells.every((c) => ['0', '1', '2', '3', '4'].includes(c.getAttribute('data-level') ?? ''))).toBe(true);
    expect(cells[0].getAttribute('data-level')).toBe('4');
  });

  it('is decorative: hidden from screen readers, and the grid holds no text, numbers or labels', () => {
    const wrapper = el().querySelector('.scroll') as HTMLElement;

    expect(wrapper.getAttribute('aria-hidden')).toBe('true');
    expect(wrapper.contains(el().querySelector('.grid'))).toBe(true);
    expect(wrapper.textContent?.trim()).toBe('');
    expect(wrapper.querySelectorAll('[aria-label], [title], [role]').length).toBe(0);
  });
});
