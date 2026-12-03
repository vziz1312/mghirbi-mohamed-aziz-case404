import { TestBed } from '@angular/core/testing';
import { DashboardStatsComponent, Stat } from './dashboard-stats.component';

describe('DashboardStatsComponent', () => {
  function render(stats: Stat[]) {
    const fixture = TestBed.createComponent(DashboardStatsComponent);
    fixture.componentRef.setInput('stats', stats);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const texts = (el: HTMLElement, selector: string) =>
    Array.from(el.querySelectorAll(selector)).map((node) => node.textContent?.trim());

  it('shows each figure with its label, in the order given', () => {
    const el = render([
      { label: 'Cases solved', value: 12 },
      { label: 'Points', value: 1250 },
    ]);

    expect(texts(el, 'dt')).toEqual(['Cases solved', 'Points']);
    expect(texts(el, '.value')).toEqual(['12', '1,250']);
  });

  it('shows 0 as 0 (new user) and a dash when the value is not known', () => {
    const el = render([
      { label: 'Cases solved', value: 0 },
      { label: 'Points', value: null },
    ]);

    expect(texts(el, '.value')).toEqual(['0', '—']);
  });

  it('writes the note only for the figures that have one', () => {
    const el = render([
      { label: 'Last 7 days', value: 3, note: 'cases solved' },
      { label: 'Points', value: 5 },
    ]);

    expect(texts(el, '.note')).toEqual(['cases solved']);
  });
});
