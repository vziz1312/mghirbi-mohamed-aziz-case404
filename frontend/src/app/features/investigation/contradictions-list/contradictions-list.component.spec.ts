import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { MyFlags } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { LOADING, LoadState, failed, ready } from '../../../core/utils/load-state';
import { ContradictionsListComponent } from './contradictions-list.component';

const suspects: Suspect[] = [
  {
    id: 11, caseId: 1, name: 'Elena Ward', role: 'Assistant', age: null, connection: null, description: null, statement: null,
    statements: [{ id: 7, position: 0, text: 'I left the studio at 22:00.' }],
  },
];

const evidence: Evidence[] = [
  { id: 4, caseId: 1, code: 'E04', name: 'Phone records', description: null, forensicFindings: null, type: 'TABLE', content: {} },
];

describe('ContradictionsListComponent', () => {
  let fixture: ComponentFixture<ContradictionsListComponent>;
  let retries: number;
  const el = () => fixture.nativeElement as HTMLElement;

  function show(state: LoadState<MyFlags>, withMaterial = true) {
    retries = 0;
    fixture = TestBed.createComponent(ContradictionsListComponent);
    fixture.componentRef.setInput('state', state);
    if (withMaterial) {
      fixture.componentRef.setInput('suspects', suspects);
      fixture.componentRef.setInput('evidence', evidence);
    }
    fixture.componentInstance.retry.subscribe(() => retries++);
    fixture.detectChanges();
  }

  it('shows a loading message while the flags load', () => {
    show(LOADING);

    expect(el().querySelector('[role="status"]')?.textContent).toContain('Checking your findings');
    expect(el().querySelector('.found')).toBeNull();
  });

  it('shows the failure and a Try again button that emits retry', () => {
    show(failed({ kind: 'unauthorized', message: 'Your session has expired.' }));

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Your session has expired.');
    (el().querySelector('button') as HTMLButtonElement).click();
    expect(retries).toBe(1);
  });

  it('says nothing was found yet, and still shows the flags left', () => {
    show(ready({ found: [], wrongFlagsLeft: 5 }));

    expect(el().textContent).toContain('Nothing found yet');
    expect(el().querySelector('.left')?.textContent).toContain('5 of 5');
  });

  it('lists each found pair with the speaker, the sentence and the exhibit', () => {
    show(ready({ found: [{ statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 3 }));

    const items = el().querySelectorAll('li.pair');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Elena Ward');
    expect(items[0].textContent).toContain('I left the studio at 22:00.');
    expect(items[0].textContent).toContain('E04');
    expect(items[0].textContent).toContain('Phone records');
    expect(el().querySelector('.left')?.textContent).toContain('3 of 5');
  });

  it('puts one brass marker per pair, hidden from screen readers', () => {
    show(ready({ found: [{ statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 3 }));

    const marker = el().querySelector('li.pair .marker') as HTMLElement;
    expect(marker.getAttribute('aria-hidden')).toBe('true');
  });

  it('falls back to the ids when the case material is not loaded', () => {
    show(ready({ found: [{ statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 3 }), false);

    const text = el().querySelector('li.pair')!.textContent;
    expect(text).toContain('#7');
    expect(text).toContain('#4');
  });

  it('keeps the order the server sent', () => {
    show(ready({ found: [{ statementId: 9, evidenceId: 1 }, { statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 2 }));

    const items = Array.from(el().querySelectorAll('li.pair'));
    expect(items[0].textContent).toContain('#9');
    expect(items[1].textContent).toContain('Elena Ward');
  });

  it('never shows an explanation: the list only has what the server confirmed', () => {
    show(ready({ found: [{ statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 3 }));

    expect(el().textContent?.toLowerCase()).not.toContain('explanation');
  });
});
