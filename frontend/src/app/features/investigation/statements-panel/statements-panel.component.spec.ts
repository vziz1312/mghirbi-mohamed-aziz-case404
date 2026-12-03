import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Suspect } from '../../../core/models/suspect.model';
import { StatementsPanelComponent } from './statements-panel.component';

const suspect = (id: number, name: string, statements: Suspect['statements']): Suspect => ({
  id, caseId: 1, name, role: 'Assistant', age: null, connection: null, description: null, statement: null, statements,
});

describe('StatementsPanelComponent', () => {
  let fixture: ComponentFixture<StatementsPanelComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  function show(suspects: Suspect[]) {
    fixture = TestBed.createComponent(StatementsPanelComponent);
    fixture.componentRef.setInput('suspects', suspects);
    fixture.detectChanges();
  }

  it('shows each suspect with name and role', () => {
    show([suspect(11, 'Claire Dubois', []), suspect(12, 'Marc Lefort', [])]);

    expect(el().querySelectorAll('.suspect').length).toBe(2);
    expect(el().textContent).toContain('Claire Dubois');
    expect(el().textContent).toContain('Assistant');
  });

  it('puts every sentence in its own element that carries its id', () => {
    show([suspect(11, 'Claire Dubois', [
      { id: 101, position: 1, text: 'I was home.' },
      { id: 102, position: 2, text: 'I never touched the flash unit.' },
    ])]);

    const items = Array.from(el().querySelectorAll('[data-statement-id]'));
    expect(items.map((i) => i.getAttribute('data-statement-id'))).toEqual(['101', '102']);
    expect(items.map((i) => i.textContent?.trim())).toEqual(['I was home.', 'I never touched the flash unit.']);
  });

  it('orders the sentences by position, not by arrival order', () => {
    show([suspect(11, 'Claire Dubois', [
      { id: 2, position: 2, text: 'Second.' },
      { id: 1, position: 1, text: 'First.' },
    ])]);

    const texts = Array.from(el().querySelectorAll('.statement')).map((i) => i.textContent?.trim());
    expect(texts).toEqual(['First.', 'Second.']);
  });

  it('says so when a suspect has no statement', () => {
    show([suspect(12, 'Marc Lefort', [])]);

    expect(el().textContent).toContain('No statement on record.');
    expect(el().querySelector('[data-statement-id]')).toBeNull();
  });

  describe('found contradictions', () => {
    const claire = suspect(11, 'Claire Dubois', [
      { id: 101, position: 1, text: 'I was home.' },
      { id: 102, position: 2, text: 'I never touched the flash unit.' },
    ]);

    function showFound(foundIds: Set<number>) {
      fixture = TestBed.createComponent(StatementsPanelComponent);
      fixture.componentRef.setInput('suspects', [claire]);
      fixture.componentRef.setInput('foundIds', foundIds);
      fixture.detectChanges();
    }

    it('has no button and no form of its own: flagging is in the Investigation room', () => {
      show([claire]);

      expect(el().querySelector('button, form, select')).toBeNull();
      expect(el().querySelector('.found-tag')).toBeNull();
    });

    it('marks only the found sentences, with a brass class and a visible tag', () => {
      showFound(new Set([102]));

      const items = Array.from(el().querySelectorAll('.statement'));
      expect(items.map((i) => i.classList.contains('found'))).toEqual([false, true]);
      expect(items[1].querySelector('.found-tag')?.textContent).toContain('Contradiction found');
      expect(items[0].querySelector('.found-tag')).toBeNull();
    });

    it('keeps the sentence text intact next to the marker', () => {
      showFound(new Set([101]));

      expect(el().querySelector('.statement .text')?.textContent?.trim()).toBe('I was home.');
    });
  });
});
