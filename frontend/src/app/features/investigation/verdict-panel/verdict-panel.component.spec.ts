import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Evidence } from '../../../core/models/evidence.model';
import { MySolution, RightAccusation } from '../../../core/models/investigation.model';
import { VerdictPanelComponent } from './verdict-panel.component';

const evidence: Evidence[] = [
  { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'TABLE', content: {} },
  { id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null, forensicFindings: null, type: 'PHOTO', content: {} },
  { id: 23, caseId: 1, code: 'E03', name: 'Cracked flash unit', description: null, forensicFindings: null, type: 'DOCUMENT', content: {} },
];

const right: RightAccusation = {
  correct: true, attemptsLeft: 1, attemptsUsed: 2, pointsEarned: 15,
  explanation: 'Key tag #2 was issued to the culprit and was used at 22:40.', keyEvidenceIds: [21, 23],
};

describe('VerdictPanelComponent', () => {
  let fixture: ComponentFixture<VerdictPanelComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  async function show(result: MySolution | null, extra: { loading?: boolean; errorMessage?: string | null } = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(VerdictPanelComponent);
    fixture.componentRef.setInput('caseId', 1);
    fixture.componentRef.setInput('result', result);
    fixture.componentRef.setInput('loading', extra.loading ?? false);
    fixture.componentRef.setInput('errorMessage', extra.errorMessage ?? null);
    fixture.componentRef.setInput('evidence', evidence);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('after a correct answer shows points, attempts, explanation and the key evidence', async () => {
    await show(right);

    expect(el().textContent).toContain('15 pts');
    expect(el().querySelector('.figures')?.textContent).toContain('2');
    expect(el().querySelector('.explanation')?.textContent).toContain('Key tag #2 was issued to the culprit');
    const key = Array.from(el().querySelectorAll('.key li')).map((li) => li.textContent?.trim());
    expect(key).toEqual(['E01 Darkroom access log', 'E03 Cracked flash unit']);
  });

  it('links back to the case file', async () => {
    await show(right);

    expect(el().querySelector('a')?.getAttribute('href')).toBe('/cases/1');
    expect(el().querySelector('a')?.textContent).toContain('Back to the case file');
  });

  it('moves focus to the verdict heading after a fresh answer', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(VerdictPanelComponent);
    // Focus only works on an element that is in the document.
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('caseId', 1);
    fixture.componentRef.setInput('result', right);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement?.tagName).toBe('H2');
    fixture.nativeElement.remove();
  });

  it('with no result yet shows only the solved state and the link: no explanation, no points', async () => {
    await show(null);

    expect(el().textContent).toContain('You have already solved this case.');
    expect(el().querySelector('.explanation')).toBeNull();
    expect(el().querySelector('.figures')).toBeNull();
    expect(el().querySelector('.key')).toBeNull();
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/cases/1');
  });

  it('shows what my-solution returned (no "correct" or "attemptsLeft" needed)', async () => {
    const loaded: MySolution = { pointsEarned: 23, attemptsUsed: 2, explanation: 'Loaded after a refresh.', keyEvidenceIds: [22] };
    await show(loaded);

    expect(el().textContent).toContain('23 pts');
    expect(el().querySelector('.explanation')?.textContent).toContain('Loaded after a refresh.');
    expect(Array.from(el().querySelectorAll('.key li')).map((li) => li.textContent?.trim())).toEqual(['E02 Torn contact sheet']);
  });

  it('loading: shows a status message, keeps the link back, and no explanation', async () => {
    await show(null, { loading: true });

    expect(el().querySelector('[role="status"]')?.textContent).toContain('Loading your verdict');
    expect(el().querySelector('.explanation')).toBeNull();
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/cases/1');
  });

  it('error: shows the message and a Try again button that emits retry', async () => {
    await show(null, { errorMessage: 'Boom' });
    const retried = vi.fn();
    fixture.componentInstance.retry.subscribe(retried);

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Boom');
    (el().querySelector('button') as HTMLButtonElement).click();

    expect(retried).toHaveBeenCalledTimes(1);
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/cases/1');
  });

  it('no loading message and no error when the verdict is shown', async () => {
    await show(right);

    expect(el().querySelector('[role="status"]')).toBeNull();
    expect(el().querySelector('[role="alert"]')).toBeNull();
    expect(el().querySelector('button')).toBeNull();
  });

  it('does not steal focus when the verdict arrives later (after a refresh)', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(VerdictPanelComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('caseId', 1);
    fixture.componentRef.setInput('result', null);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('result', { pointsEarned: 15, attemptsUsed: 2, explanation: 'Late.', keyEvidenceIds: [] });
    fixture.detectChanges();

    expect(document.activeElement?.tagName).not.toBe('H2');
    fixture.nativeElement.remove();
  });
});
