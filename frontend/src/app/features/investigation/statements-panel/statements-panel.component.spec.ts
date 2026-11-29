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

  describe('flagging', () => {
    const claire = suspect(11, 'Claire Dubois', [
      { id: 101, position: 1, text: 'I was home.' },
      { id: 102, position: 2, text: 'I never touched the flash unit.' },
    ]);
    // Direct children only: the open flag form has its own buttons inside the sentence.
    const buttons = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.statement > button'));

    function showFlaggable(inputs: { flaggable?: boolean; foundIds?: Set<number>; openId?: number | null } = {}) {
      fixture = TestBed.createComponent(StatementsPanelComponent);
      fixture.componentRef.setInput('suspects', [claire]);
      for (const [key, value] of Object.entries(inputs)) {
        fixture.componentRef.setInput(key, value);
      }
      fixture.detectChanges();
    }

    it('shows no Flag button and no marker by default', () => {
      show([claire]);

      expect(buttons().length).toBe(0);
      expect(el().querySelector('.found-tag')).toBeNull();
    });

    it('puts one Flag button on every sentence when flaggable', () => {
      showFlaggable({ flaggable: true });

      expect(buttons().length).toBe(2);
      expect(buttons()[0].textContent).toContain('Flag');
    });

    it('gives each button a name that says which statement it flags', () => {
      showFlaggable({ flaggable: true });

      expect(buttons()[0].textContent).toContain('this statement of Claire Dubois');
    });

    it('emits the id of the sentence whose button was pressed', () => {
      const sent: number[] = [];
      showFlaggable({ flaggable: true });
      fixture.componentInstance.flagRequested.subscribe((id) => sent.push(id));

      buttons()[1].click();

      expect(sent).toEqual([102]);
    });

    it('marks the open sentence with aria-expanded', () => {
      showFlaggable({ flaggable: true, openId: 101 });

      expect(buttons().map((b) => b.getAttribute('aria-expanded'))).toEqual(['true', 'false']);
    });

    it('marks only the found sentences, with a brass class and a visible tag', () => {
      showFlaggable({ foundIds: new Set([102]) });

      const items = Array.from(el().querySelectorAll('.statement'));
      expect(items.map((i) => i.classList.contains('found'))).toEqual([false, true]);
      expect(items[1].querySelector('.found-tag')?.textContent).toContain('Contradiction found');
      expect(items[0].querySelector('.found-tag')).toBeNull();
    });

    it('keeps the Flag button on a found sentence, since it can contradict more than one exhibit', () => {
      showFlaggable({ flaggable: true, foundIds: new Set([101]) });

      expect(buttons().length).toBe(2);
    });

    it('shows the flag form only under the open sentence', () => {
      showFlaggable({ flaggable: true, openId: 102 });

      const slots = el().querySelectorAll('.flag-slot');
      expect(slots.length).toBe(1);
      expect(slots[0].closest('.statement')?.getAttribute('data-statement-id')).toBe('102');
      expect(slots[0].querySelector('blockquote')?.textContent).toContain('I never touched the flash unit.');
    });

    it('shows no form when flagging is off, even if a sentence is marked open', () => {
      showFlaggable({ flaggable: false, openId: 101 });

      expect(el().querySelector('.flag-slot')).toBeNull();
    });

    it('forwards the form inputs: exhibits, flags left and the notice', () => {
      showFlaggable({ flaggable: true, openId: 101 });
      fixture.componentRef.setInput('evidence', [
        { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'TABLE', content: {} },
      ]);
      fixture.componentRef.setInput('wrongFlagsLeft', 3);
      fixture.componentRef.setInput('notice', { kind: 'wrong', text: 'Not a contradiction.' });
      fixture.detectChanges();

      expect(el().querySelectorAll('.flag-slot option').length).toBe(2);
      expect(el().querySelector('.flag-slot .left')?.textContent).toContain('3');
      expect(el().querySelector('.flag-slot .outcome')?.textContent).toContain('Not a contradiction.');
    });

    it('forwards the form outputs: the pair that was sent and the cancel', () => {
      const sent: unknown[] = [];
      let closed = 0;
      showFlaggable({ flaggable: true, openId: 101 });
      fixture.componentRef.setInput('evidence', [
        { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'TABLE', content: {} },
      ]);
      fixture.componentInstance.flagSent.subscribe((r) => sent.push(r));
      fixture.componentInstance.flagClosed.subscribe(() => closed++);
      fixture.detectChanges();

      const select = el().querySelector('.flag-slot select') as HTMLSelectElement;
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      (el().querySelector('.flag-slot button[type="submit"]') as HTMLButtonElement).click();
      (el().querySelector('.flag-slot button[type="button"]') as HTMLButtonElement).click();

      expect(sent).toEqual([{ statementId: 101, evidenceId: 21 }]);
      expect(closed).toBe(1);
    });

    it('keeps the sentence text intact next to the marker and the button', () => {
      showFlaggable({ flaggable: true, foundIds: new Set([101]) });

      expect(el().querySelector('.statement .text')?.textContent?.trim()).toBe('I was home.');
    });
  });
});
