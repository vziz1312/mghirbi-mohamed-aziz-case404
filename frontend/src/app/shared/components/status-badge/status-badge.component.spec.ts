import { TestBed } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  function render(status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED') {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.stamp') as HTMLElement;
  }

  it('red text is --stamp-text: --stamp (2.9:1 on the dark background) is never a text colour', () => {
    render('OPEN');
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    expect(css).not.toMatch(/(?<![-\w])color\s*:\s*var\(--stamp\)/);
  });

  it('is set in Inter, not in the monospace font', () => {
    render('OPEN');
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/font-family\s*:\s*var\(--font-sans\)/);
    expect(css).not.toContain('--font-mono');
  });

  it('shows a readable label for the status', () => {
    expect(render('IN_PROGRESS').textContent?.trim()).toBe('In progress');
  });

  it('exposes the status as a data attribute used for styling', () => {
    expect(render('CLOSED').getAttribute('data-status')).toBe('CLOSED');
  });
});
