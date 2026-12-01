import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { FlagRequest } from '../../../core/models/investigation.model';
import { Statement } from '../../../core/models/suspect.model';
import { FlagFormComponent, FlagNotice } from './flag-form.component';

const statement: Statement = { id: 7, position: 2, text: 'I left the studio at 22:00 and went straight home.' };

const evidence: Evidence[] = [
  { id: 21, caseId: 1, code: 'E02', name: 'Door log', description: null, forensicFindings: null, type: 'TABLE', content: {} },
  { id: 22, caseId: 1, code: 'E04', name: 'Phone records', description: null, forensicFindings: null, type: 'TABLE', content: {} },
];

describe('FlagFormComponent', () => {
  let fixture: ComponentFixture<FlagFormComponent>;
  let sent: FlagRequest[];
  let cancelled: number;
  const el = () => fixture.nativeElement as HTMLElement;
  const select = () => el().querySelector('select') as HTMLSelectElement;
  const submitButton = () => el().querySelector('button[type="submit"]') as HTMLButtonElement;

  function show(inputs: { submitting?: boolean; wrongFlagsLeft?: number | null; notice?: FlagNotice | null } = {}) {
    sent = [];
    cancelled = 0;
    fixture = TestBed.createComponent(FlagFormComponent);
    fixture.componentRef.setInput('statement', statement);
    fixture.componentRef.setInput('evidence', evidence);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.componentInstance.flag.subscribe((r) => sent.push(r));
    fixture.componentInstance.cancel.subscribe(() => cancelled++);
    fixture.detectChanges();
  }

  /** Picks an option the way a user does: change the select, then dispatch the event. */
  function choose(index: number) {
    select().selectedIndex = index;
    select().dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('red text is --stamp-text: --stamp (2.9:1 on the dark background) is never a text colour', () => {
    show();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/(?<![-\w])color\s*:\s*var\(--stamp-text\)/);
    expect(css).not.toMatch(/(?<![-\w])color\s*:\s*var\(--stamp\)/);
  });

  it('shows the flagged sentence and one option per exhibit after the empty choice', () => {
    show();

    expect(el().querySelector('blockquote')?.textContent).toContain('I left the studio at 22:00');
    expect(select().options.length).toBe(3);
    expect(select().options[1].textContent).toContain('E02');
    expect(select().options[2].textContent).toContain('E04');
  });

  it('labels the select, so it has an accessible name', () => {
    show();

    const label = el().querySelector('label') as HTMLLabelElement;
    expect(label.htmlFor).toBe(select().id);
  });

  it('keeps the Flag button off until an exhibit is chosen', () => {
    show();
    expect(submitButton().disabled).toBe(true);

    choose(2);
    expect(submitButton().disabled).toBe(false);

    choose(0); // back to the empty option
    expect(submitButton().disabled).toBe(true);
  });

  it('emits the statement id and the chosen evidence id', () => {
    show();
    choose(2);

    submitButton().click();

    expect(sent).toEqual([{ statementId: 7, evidenceId: 22 }]);
  });

  it('does not emit when nothing is chosen', () => {
    show();

    el().querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(sent).toEqual([]);
  });

  it('keeps the choice after sending, so the player can adjust it after a wrong flag', () => {
    show();
    choose(1);
    submitButton().click();

    expect(select().selectedIndex).toBe(1);
  });

  it('switches the select and the button off while the request runs', () => {
    show({ submitting: true });

    expect(select().disabled).toBe(true);
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toContain('Checking');
  });

  it('shows the wrong flags left only when it is known', () => {
    show();
    expect(el().querySelector('.left')).toBeNull();

    fixture.componentRef.setInput('wrongFlagsLeft', 3);
    fixture.detectChanges();
    expect(el().querySelector('.left')?.textContent).toContain('3');
  });

  it('shows a wrong flag as a quiet status, not as an error', () => {
    show({ notice: { kind: 'wrong', text: 'Not a contradiction. 4 flags left.' } });

    const outcome = el().querySelector('.outcome') as HTMLElement;
    expect(outcome.textContent).toContain('Not a contradiction');
    expect(outcome.getAttribute('role')).toBe('status');
    expect(outcome.classList.contains('error')).toBe(false);
  });

  it('shows a real problem as an alert in the error style', () => {
    show({ notice: { kind: 'error', text: 'No flags left on this case' } });

    const outcome = el().querySelector('.outcome') as HTMLElement;
    expect(outcome.getAttribute('role')).toBe('alert');
    expect(outcome.classList.contains('error')).toBe(true);
  });

  it('emits cancel without sending a flag', () => {
    show();
    choose(1);

    (el().querySelector('button[type="button"]') as HTMLButtonElement).click();

    expect(cancelled).toBe(1);
    expect(sent).toEqual([]);
  });
});
