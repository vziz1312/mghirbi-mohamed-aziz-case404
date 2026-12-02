import { TestBed } from '@angular/core/testing';
import { CatalogChip, CatalogFiltersComponent } from './catalog-filters.component';

describe('CatalogFiltersComponent', () => {
  function render(active: CatalogChip = 'ALL', showSolved = false) {
    const fixture = TestBed.createComponent(CatalogFiltersComponent);
    fixture.componentRef.setInput('active', active);
    fixture.componentRef.setInput('showSolved', showSolved);
    fixture.detectChanges();
    const buttons = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    const labels = () => buttons().map((b) => b.textContent?.trim());
    return { fixture, buttons, labels };
  }

  it('shows only the difficulty chips when the solved cases are not known', () => {
    expect(render().labels()).toEqual(['All', 'Easy', 'Medium', 'Hard']);
  });

  it('adds Not solved and Solved when they are known', () => {
    expect(render('ALL', true).labels()).toEqual(['All', 'Easy', 'Medium', 'Hard', 'Not solved', 'Solved']);
  });

  it('uses real buttons that submit nothing', () => {
    expect(render().buttons().every((b) => b.type === 'button')).toBe(true);
  });

  it('presses only the active chip', () => {
    const pressed = render('MEDIUM').buttons().map((b) => b.getAttribute('aria-pressed'));

    expect(pressed).toEqual(['false', 'false', 'true', 'false']);
  });

  it('says which chip was pressed', () => {
    const { fixture, buttons } = render('ALL', true);
    const chosen: CatalogChip[] = [];
    fixture.componentInstance.chosen.subscribe((c) => chosen.push(c));

    buttons()[3].click();
    buttons()[4].click();

    expect(chosen).toEqual(['HARD', 'NOT_SOLVED']);
  });
});
