import { TestBed } from '@angular/core/testing';
import { Difficulty } from '../../../core/models/case-file.model';
import { DifficultyTagComponent } from './difficulty-tag.component';

describe('DifficultyTagComponent', () => {
  function render(difficulty: Difficulty) {
    const fixture = TestBed.createComponent(DifficultyTagComponent);
    fixture.componentRef.setInput('difficulty', difficulty);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.tag') as HTMLElement;
  }

  it('is set in Inter, not in the monospace font', () => {
    render('EASY');
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/font-family\s*:\s*var\(--font-sans\)/);
    expect(css).not.toContain('--font-mono');
  });

  it('shows a readable label for each difficulty', () => {
    expect(render('EASY').textContent).toContain('Easy');
    expect(render('MEDIUM').textContent).toContain('Medium');
    expect(render('HARD').textContent).toContain('Hard');
  });

  it('starts with text for screen readers so the tag is not just a bare word', () => {
    const hidden = render('HARD').querySelector('.visually-hidden');
    expect(hidden?.textContent).toContain('Difficulty:');
  });

  it('exposes the difficulty as a data attribute', () => {
    expect(render('MEDIUM').getAttribute('data-difficulty')).toBe('MEDIUM');
  });

  it('stays neutral unless the toned input is set', () => {
    expect(render('HARD').classList.contains('toned')).toBe(false);
  });

  it('colours the toned tag brass, and red for hard, with a border of the same colour', () => {
    const fixture = TestBed.createComponent(DifficultyTagComponent);
    fixture.componentRef.setInput('difficulty', 'HARD');
    fixture.componentRef.setInput('toned', true);
    fixture.detectChanges();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(fixture.nativeElement.querySelector('.tag').classList.contains('toned')).toBe(true);
    expect(css).toMatch(/\.toned[^{]*\{[^}]*color\s*:\s*var\(--brass\)/);
    expect(css).toMatch(/\.toned[^{]*\[data-difficulty=.?HARD.?\][^{]*\{[^}]*color\s*:\s*var\(--stamp-text\)/);
    expect(css).toMatch(/border\s*:\s*1px solid currentColor/i);
  });
});
