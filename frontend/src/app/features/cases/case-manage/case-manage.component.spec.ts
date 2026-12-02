import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CaseFile } from '../../../core/models/case-file.model';
import { Evidence } from '../../../core/models/evidence.model';
import { Solution } from '../../../core/models/solution.model';
import { Suspect } from '../../../core/models/suspect.model';
import { EvidenceService } from '../../../core/services/evidence.service';
import { SuspectService } from '../../../core/services/suspect.service';
import { CaseManageComponent } from './case-manage.component';

const caseFile: CaseFile = {
  id: 7, code: '007', title: 'The Studio Door', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: 'nora', playable: false,
};
const suspect = (id: number, name: string): Suspect => ({
  id, caseId: 7, name, role: 'Witness', age: null, connection: null, description: null, statement: null, statements: [],
});
const exhibit = (id: number, code: string, name: string): Evidence => ({
  id, caseId: 7, code, name, description: null, forensicFindings: null, type: null, content: null,
});

const suspects = [suspect(3, 'Elena Vale'), suspect(4, 'Victor Hale')];
const evidence = [exhibit(10, 'E01', 'Studio door log'), exhibit(11, 'E02', 'Phone records')];
const draft: Solution = {
  culpritSuspectId: null, keyEvidenceIds: [], explanation: null, playable: false, missing: ['Solution saved'],
};

const SOLUTION_URL = '/api/cases/7/solution';
const CONTRADICTIONS_URL = '/api/cases/7/contradictions';

describe('CaseManageComponent: the Solution section', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  const forCase = (request: TestRequest['request'], url: string, param?: string) =>
    request.url === url && (param === undefined || request.params.get('caseId') === param);

  /** Opens the page and answers the three requests it sends at once. */
  async function open(answers: { caseStatus?: number; failedList?: 'suspects' | 'evidence' } = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id/manage', component: CaseManageComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cases/7/manage');
    el = harness.routeNativeElement as HTMLElement;

    const caseRequest = http.expectOne('/api/cases/7');
    if (answers.caseStatus) {
      caseRequest.flush({ detail: 'Case 7 not found' }, { status: answers.caseStatus, statusText: 'Not Found' });
    } else {
      caseRequest.flush(caseFile);
    }
    for (const [name, list] of [['suspects', suspects], ['evidence', evidence]] as const) {
      const request = http.expectOne((r) => forCase(r, `/api/${name}`, '7'));
      if (answers.failedList === name) {
        request.flush({ detail: `The ${name} could not be read` }, { status: 500, statusText: 'Server Error' });
      } else {
        request.flush(list);
      }
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Answers the solution request the editor sends once the case is on screen. */
  async function answerSolution(solution: Solution = draft) {
    http.expectOne({ method: 'GET', url: SOLUTION_URL }).flush(solution);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Answers the contradictions request the second editor sends at the same time. */
  async function answerContradictions() {
    http.expectOne({ method: 'GET', url: CONTRADICTIONS_URL }).flush({ contradictions: [] });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Presses Delete, then "Yes, delete", on the nth suspect of the page. */
  function deleteSuspect(index: number) {
    const row = el.querySelectorAll('article.entry')[index];
    row.querySelector<HTMLButtonElement>('button.btn.danger')!.click();
    harness.detectChanges();
    Array.from(row.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Yes, delete'))!.click();
    harness.detectChanges();
  }

  afterEach(() => http.verify());

  it('shows the case title as a user-written title: a long one wraps instead of widening the page', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    expect(el.querySelector('h1')?.textContent).toContain('The Studio Door');
    expect(el.querySelector('h1')?.classList.contains('user-title')).toBe(true);
  });

  it('shows the Solution section, built from the suspects and the evidence of the case', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    expect(el.querySelector('#solution-title')?.textContent).toContain('Solution');
    const options = Array.from(el.querySelectorAll('select option')).map((o) => o.textContent?.trim());
    expect(options).toEqual(['Choose a suspect', 'Elena Vale · Witness', 'Victor Hale · Witness']);
    expect(el.querySelectorAll('.solution input[type="checkbox"]').length).toBe(2);
  });

  it('puts the Contradictions section right under the Solution section', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    const solution = el.querySelector('app-solution-editor')!;
    const contradictions = el.querySelector('app-contradiction-editor')!;
    expect(contradictions.previousElementSibling).toBe(solution);
    expect(el.querySelector('#contradictions-title')?.textContent).toContain('Contradictions');
  });

  it('the 409 for deleting the culprit shows in the page banner, and nothing else changes', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    deleteSuspect(0);
    http.expectOne({ method: 'DELETE', url: '/api/suspects/3' }).flush(
      { detail: 'This suspect is the culprit of the solution. Change the solution first' },
      { status: 409, statusText: 'Conflict' },
    );
    harness.detectChanges();

    expect(el.querySelector('.notice.error')?.textContent).toContain('This suspect is the culprit of the solution');
    expect(el.querySelectorAll('article.entry').length).toBeGreaterThanOrEqual(2);   // the suspect is still listed
    http.expectNone({ method: 'GET', url: SOLUTION_URL });   // the lists did not change: no reload
  });

  // ---------- the playable checklist ----------

  const checklist = () =>
    Array.from(el.querySelectorAll('app-playable-checklist li')).map((li) => ({
      state: li.getAttribute('data-state'),
      text: li.querySelector('.text')!.textContent!.trim(),
    }));
  const checklistStates = () => checklist().map((row) => row.state);

  it('puts the checklist after the cards, in the same layout', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    const layout = el.querySelector('.layout')!;
    expect(Array.from(layout.children).map((child) => child.tagName)).toEqual(['DIV', 'APP-PLAYABLE-CHECKLIST']);
  });

  it('fills the checklist from the lists and the solution already loaded', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    expect(checklist()).toEqual([
      { state: 'done', text: '2+ suspects (2 added)' },
      { state: 'done', text: '2+ evidence items (2 added)' },
      { state: 'missing', text: 'Solution saved' },
    ]);
  });

  it('while this case\'s lists have not loaded, the rows say "Checking…" and none claims "Done"', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id/manage', component: CaseManageComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    // The services are singletons: leave another case's two suspects and two evidence items in them
    TestBed.inject(SuspectService).loadByCase(3).subscribe();
    TestBed.inject(EvidenceService).loadByCase(3).subscribe();
    http.expectOne((r) => forCase(r, '/api/suspects', '3')).flush(suspects);
    http.expectOne((r) => forCase(r, '/api/evidence', '3')).flush(evidence);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cases/7/manage');
    el = harness.routeNativeElement as HTMLElement;

    // The case answers, its lists do not (no whenStable here: it would wait for them)
    http.expectOne('/api/cases/7').flush(caseFile);
    const suspectsRequest = http.expectOne((r) => forCase(r, '/api/suspects', '7'));
    const evidenceRequest = http.expectOne((r) => forCase(r, '/api/evidence', '7'));
    harness.detectChanges();
    http.expectOne({ method: 'GET', url: SOLUTION_URL }).flush({ ...draft, culpritSuspectId: 3, playable: true });
    harness.detectChanges();

    const panel = el.querySelector('app-playable-checklist')!;
    expect(checklistStates()).toEqual(['checking', 'checking', 'checking']);
    expect(panel.querySelectorAll('.checking').length).toBe(3);
    expect(panel.textContent).toContain('Checking…');
    expect(panel.textContent).not.toContain('Done');
    expect(panel.textContent).not.toContain('This case is playable.');

    suspectsRequest.flush(suspects);
    harness.detectChanges();
    expect(checklistStates()).toEqual(['checking', 'checking', 'checking']);   // one list is not enough

    evidenceRequest.flush(evidence);
    harness.detectChanges();
    expect(checklistStates()).toEqual(['done', 'done', 'done']);
    await answerContradictions();
  });

  for (const failedList of ['suspects', 'evidence'] as const) {
    it(`when the ${failedList} list fails to load, the rows stay on "Checking…" and nothing says done or playable`, async () => {
      await open({ failedList });
      // The server even says the case is playable: the panel still must not claim it
      await answerSolution({ ...draft, culpritSuspectId: 3, playable: true, missing: [] });
      await answerContradictions();

      const panel = el.querySelector('app-playable-checklist')!;
      expect(el.querySelector('.notice.error')?.textContent).toContain(`The ${failedList} could not be read`);
      expect(checklistStates()).toEqual(['checking', 'checking', 'checking']);
      expect(panel.querySelectorAll('.checking').length).toBe(3);
      expect(panel.textContent).not.toContain('Done');
      expect(panel.querySelector('.verdict')?.textContent).not.toContain('This case is playable.');
    });
  }

  it('updates the checklist when a suspect is deleted on the same page', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    deleteSuspect(1);
    http.expectOne({ method: 'DELETE', url: '/api/suspects/4' }).flush(null, { status: 204, statusText: 'No Content' });
    harness.detectChanges();
    await answerSolution();

    expect(checklist()[0]).toEqual({ state: 'missing', text: '2+ suspects (1 added)' });
  });

  it('marks "Solution saved" as done, and the case as playable, as soon as the solution is saved', async () => {
    await open();
    await answerSolution();
    await answerContradictions();

    const select = el.querySelector<HTMLSelectElement>('.solution select')!;
    select.selectedIndex = 1;   // 0 is the placeholder
    select.dispatchEvent(new Event('change'));
    el.querySelector<HTMLInputElement>('.solution input[type="checkbox"]')!.click();
    const explanation = el.querySelector<HTMLTextAreaElement>('.solution textarea')!;
    explanation.value = 'Her key tag opened the door.';
    explanation.dispatchEvent(new Event('input'));
    harness.detectChanges();
    el.querySelector<HTMLButtonElement>('.solution button[type="submit"]')!.click();
    http.expectOne({ method: 'PUT', url: SOLUTION_URL }).flush({
      culpritSuspectId: 3, keyEvidenceIds: [10], explanation: 'Her key tag opened the door.', playable: true, missing: [],
    });
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(checklistStates()).toEqual(['done', 'done', 'done']);
    expect(el.querySelector('app-playable-checklist .verdict')?.textContent).toContain('This case is playable.');
  });

  it('a case that cannot be loaded has no Solution section and asks for no solution', async () => {
    await open({ caseStatus: 404 });

    expect(el.textContent).toContain('Case 7 not found');
    expect(el.querySelector('app-solution-editor')).toBeNull();
    expect(el.querySelector('app-contradiction-editor')).toBeNull();
    http.expectNone({ method: 'GET', url: SOLUTION_URL });
    http.expectNone({ method: 'GET', url: CONTRADICTIONS_URL });
  });
});
