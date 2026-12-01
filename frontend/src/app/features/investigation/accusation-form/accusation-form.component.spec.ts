import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { AccusationRequest } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { AccusationFormComponent, AccusationNotice } from './accusation-form.component';

const suspects: Suspect[] = [
  { id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: null, connection: null, description: null, statement: null, statements: [] },
  { id: 12, caseId: 1, name: 'Marc Lefort', role: 'Gallery owner', age: null, connection: null, description: null, statement: null, statements: [] },
];

const evidence: Evidence[] = [
  { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'TABLE', content: {} },
  { id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null, forensicFindings: null, type: 'PHOTO', content: {} },
];

describe('AccusationFormComponent', () => {
  let fixture: ComponentFixture<AccusationFormComponent>;
  let sent: AccusationRequest[];
  const el = () => fixture.nativeElement as HTMLElement;
  const button = () => el().querySelector('button[type="submit"]') as HTMLButtonElement;
  const radios = () => Array.from(el().querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  const boxes = () => Array.from(el().querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));

  function show(inputs: { submitting?: boolean; disabled?: boolean; attemptsUsed?: number; notice?: AccusationNotice | null } = {}) {
    sent = [];
    fixture = TestBed.createComponent(AccusationFormComponent);
    fixture.componentRef.setInput('suspects', suspects);
    fixture.componentRef.setInput('evidence', evidence);
    fixture.componentRef.setInput('difficulty', 'MEDIUM');
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.componentInstance.accuse.subscribe((r) => sent.push(r));
    fixture.detectChanges();
  }

  const choose = (input: HTMLInputElement) => {
    input.click();
    fixture.detectChanges();
  };

  it('a wrong answer is red --stamp-text, in the text and in the border: --stamp is only 2.9:1', () => {
    show();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/border-color\s*:\s*var\(--stamp-text\)/);
    expect(css).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    expect(css).not.toContain('var(--stamp)');
  });

  it('groups the choices in labelled fieldsets: one radio per suspect, one checkbox per exhibit', () => {
    show();

    expect(el().querySelectorAll('fieldset legend').length).toBe(2);
    expect(radios().length).toBe(2);
    expect(boxes().length).toBe(2);
    expect(el().querySelectorAll('label.choice').length).toBe(4);
    expect(el().textContent).toContain('Claire Dubois');
    expect(el().textContent).toContain('E02');
  });

  it('keeps the button disabled until a suspect AND at least one exhibit are chosen', () => {
    show();
    expect(button().disabled).toBe(true);

    choose(radios()[0]);
    expect(button().disabled).toBe(true);

    choose(boxes()[1]);
    expect(button().disabled).toBe(false);

    choose(boxes()[1]); // untick again
    expect(button().disabled).toBe(true);
  });

  it('emits the chosen suspect and evidence ids, and keeps the selection afterwards', () => {
    show();
    choose(radios()[1]);
    choose(boxes()[0]);
    choose(boxes()[1]);

    button().click();
    fixture.detectChanges();

    expect(sent).toEqual([{ suspectId: 12, evidenceIds: [21, 22] }]);
    expect(radios()[1].checked).toBe(true);
    expect(boxes().map((b) => b.checked)).toEqual([true, true]);
  });

  it('disables the button and says "Checking…" while the request runs, so it cannot be sent twice', () => {
    show({ submitting: true });
    choose(radios()[0]);
    choose(boxes()[0]);

    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Checking');
    button().click();
    expect(sent).toEqual([]);
  });

  it('disables every field and the button when the form is locked', () => {
    show({ disabled: true });

    expect(radios().every((r) => r.disabled)).toBe(true);
    expect(boxes().every((b) => b.disabled)).toBe(true);
    expect(button().disabled).toBe(true);
  });

  it('shows "Points if right" from the difficulty and the attempts already used', () => {
    show();
    expect(el().querySelector('.points')?.textContent).toContain('Points if right');
    expect(el().querySelector('.points .value')?.textContent).toContain('20 pts');

    fixture.componentRef.setInput('attemptsUsed', 1);
    fixture.detectChanges();
    expect(el().querySelector('.points .value')?.textContent).toContain('15 pts');

    fixture.componentRef.setInput('attemptsUsed', 2);
    fixture.detectChanges();
    expect(el().querySelector('.points .value')?.textContent).toContain('10 pts');
  });

  it('shows the notice it is given, as an alert', () => {
    show({ notice: { kind: 'wrong', text: 'Incorrect. 2 attempts left.' } });

    const alert = el().querySelector('[role="alert"]');
    expect(alert?.textContent).toBe('Incorrect. 2 attempts left.');
    expect(alert?.classList.contains('wrong')).toBe(true);
  });
});
