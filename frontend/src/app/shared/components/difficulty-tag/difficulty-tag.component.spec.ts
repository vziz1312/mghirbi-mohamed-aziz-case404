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
});
