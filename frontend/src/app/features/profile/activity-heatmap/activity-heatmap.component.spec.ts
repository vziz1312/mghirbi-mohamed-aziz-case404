import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivityDay } from '../../../core/models/profile.model';
import { ActivityHeatmapComponent } from './activity-heatmap.component';

/** 2026-11-29 is a Sunday: the last column is a full week and the window starts on 2025-11-30. */
const TODAY = '2026-11-29';

describe('ActivityHeatmapComponent', () => {
  let fixture: ComponentFixture<ActivityHeatmapComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const cells = () => Array.from(el().querySelectorAll<HTMLElement>('.days .cell[role="img"]'));
  const cellOn = (label: string) => cells().find((c) => c.getAttribute('aria-label') === label) as HTMLElement;

  function show(activity: ActivityDay[]) {
    fixture = TestBed.createComponent(ActivityHeatmapComponent);
    fixture.componentRef.setInput('activity', activity);
    fixture.componentRef.setInput('today', TODAY);
    fixture.detectChanges();
  }

  const sample: ActivityDay[] = [
    { date: '2026-11-12', count: 3 },
    { date: '2026-11-28', count: 1 },
  ];

  // ---------- title and range ----------

  it('says how many cases were solved in the last year', () => {
    show(sample);

    expect(el().querySelector('h2')?.textContent).toContain('4 cases solved in the last year');
  });

  it('says "1 case" in the singular and "0 cases" for an empty year', () => {
    show([{ date: '2026-11-12', count: 1 }]);
    expect(el().querySelector('h2')?.textContent).toContain('1 case solved in the last year');

    show([]);
    expect(el().querySelector('h2')?.textContent).toContain('0 cases solved in the last year');
  });

  it('shows the range of the grid, from the first day of the window to today', () => {
    show(sample);

    // The window is 365 days: today (29 Nov 2026) minus 364 days is 30 Nov 2025
    expect(el().querySelector('.range')?.textContent?.trim()).toBe('Nov 2025 – Nov 2026');
  });

  // ---------- the squares ----------

  it('draws one labelled square per day of the 365-day window', () => {
    show(sample);

    expect(cells().length).toBe(365);
    expect(el().querySelectorAll('.days .cell').length).toBe(371);   // 53 x 7, the first 6 are blank
  });

  it('gives every square a text label like "3 cases solved on 12 Nov"', () => {
    show(sample);

    expect(cellOn('3 cases solved on 12 Nov')).toBeDefined();
    expect(cellOn('1 case solved on 28 Nov')).toBeDefined();
    expect(cellOn('No case solved on 29 Nov')).toBeDefined();
    expect(cells().every((c) => (c.getAttribute('aria-label') ?? '').length > 0)).toBe(true);
  });

  it('colours each square by its level', () => {
    show([{ date: '2026-11-12', count: 3 }, { date: '2026-11-13', count: 9 }]);

    expect(cellOn('3 cases solved on 12 Nov').getAttribute('data-level')).toBe('3');
    expect(cellOn('9 cases solved on 13 Nov').getAttribute('data-level')).toBe('4');
    expect(cellOn('No case solved on 29 Nov').getAttribute('data-level')).toBe('0');
  });

  it('hides the blank squares from screen readers', () => {
    show(sample);

    const blanks = Array.from(el().querySelectorAll('.days .cell.blank'));
    expect(blanks.length).toBe(6);
    expect(blanks.every((b) => b.getAttribute('aria-hidden') === 'true' && !b.hasAttribute('aria-label'))).toBe(true);
  });

  it('lets the keyboard reach only the days with a solve', () => {
    show(sample);

    const focusable = cells().filter((c) => c.getAttribute('tabindex') === '0');
    expect(focusable.map((c) => c.getAttribute('aria-label'))).toEqual([
      '3 cases solved on 12 Nov',
      '1 case solved on 28 Nov',
    ]);
  });

  // ---------- the readout ----------

  it('shows a hint until a square is hovered or focused', () => {
    show(sample);

    expect(el().querySelector('.readout')?.textContent).toContain('Hover or focus a coloured square');
  });

  it('shows the label of the focused square under the grid, and the hint again on blur', () => {
    show(sample);
    const day = cellOn('3 cases solved on 12 Nov');

    day.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(el().querySelector('.readout')?.textContent).toContain('3 cases solved on 12 Nov');

    day.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(el().querySelector('.readout')?.textContent).toContain('Hover or focus');
  });

  it('shows the label of a hovered square, even one with no solve', () => {
    show(sample);

    cellOn('No case solved on 29 Nov').dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();

    expect(el().querySelector('.readout')?.textContent).toContain('No case solved on 29 Nov');
  });

  it('keeps the readout out of the accessibility tree: the squares already have their labels', () => {
    show(sample);

    expect(el().querySelector('.readout')?.getAttribute('aria-hidden')).toBe('true');
  });

  // ---------- months, legend, scrolling ----------

  it('names the months above the grid, for the eye only', () => {
    show(sample);

    const months = el().querySelector('.months') as HTMLElement;
    expect(months.getAttribute('aria-hidden')).toBe('true');
    const names = Array.from(months.querySelectorAll('.month')).map((m) => m.textContent?.trim()).filter(Boolean);
    expect(names).toContain('Dec');
    expect(names).toContain('Nov');
    expect(names.length).toBe(12);
  });

  it('shows a visible legend from Less to More, with the numbers 0 to 4+', () => {
    show(sample);

    const legend = el().querySelector('.legend') as HTMLElement;
    expect(legend.textContent).toContain('Less');
    expect(legend.textContent).toContain('More');
    expect(Array.from(legend.querySelectorAll('.num')).map((n) => n.textContent?.trim())).toEqual(['0', '1', '2', '3', '4+']);
    const swatches = Array.from(legend.querySelectorAll('.swatch'));
    expect(swatches.map((s) => s.getAttribute('data-level'))).toEqual(['0', '1', '2', '3', '4']);
    expect(swatches.every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('scrolls sideways inside a labelled, focusable box', () => {
    show(sample);

    const box = el().querySelector('.scroller') as HTMLElement;
    expect(box.getAttribute('role')).toBe('region');
    expect(box.getAttribute('aria-label')).toContain('Activity heatmap');
    expect(box.getAttribute('tabindex')).toBe('0');
  });
});
