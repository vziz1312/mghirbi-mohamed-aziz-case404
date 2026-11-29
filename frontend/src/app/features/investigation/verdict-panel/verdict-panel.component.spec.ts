import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Evidence } from '../../../core/models/evidence.model';
import { RightAccusation } from '../../../core/models/investigation.model';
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

  async function show(result: RightAccusation | null) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(VerdictPanelComponent);
    fixture.componentRef.setInput('caseId', 1);
    fixture.componentRef.setInput('result', result);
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

  it('after a refresh (no result) shows only the solved state and the link: no explanation, no points', async () => {
    await show(null);

    expect(el().textContent).toContain('You have already solved this case.');
    expect(el().querySelector('.explanation')).toBeNull();
    expect(el().querySelector('.figures')).toBeNull();
    expect(el().querySelector('.key')).toBeNull();
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/cases/1');
  });
});
