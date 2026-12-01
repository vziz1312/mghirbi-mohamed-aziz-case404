import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { Solution } from '../../../core/models/solution.model';
import { Suspect } from '../../../core/models/suspect.model';
import { SolutionEditorComponent } from './solution-editor.component';

const URL = '/api/cases/7/solution';

const suspect = (id: number, name: string): Suspect => ({
  id, caseId: 7, name, role: 'Witness', age: null, connection: null, description: null, statement: null, statements: [],
});
const exhibit = (id: number, code: string, name: string): Evidence => ({
  id, caseId: 7, code, name, description: null, forensicFindings: null, type: null, content: null,
});

const suspects = [suspect(3, 'Elena Vale'), suspect(4, 'Victor Hale')];
const evidence = [exhibit(10, 'E01', 'Studio door log'), exhibit(11, 'E02', 'Phone records')];

const empty: Solution = {
  culpritSuspectId: null, keyEvidenceIds: [], explanation: null, playable: false, missing: ['Solution saved'],
};
const saved: Solution = {
  culpritSuspectId: 3, keyEvidenceIds: [10], explanation: 'Her key tag opened the door at 22:40.', playable: true, missing: [],
};

describe('SolutionEditorComponent', () => {
  let fixture: ComponentFixture<SolutionEditorComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function create(options: { suspects?: Suspect[]; evidence?: Evidence[] } = {}) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SolutionEditorComponent);
    fixture.componentRef.setInput('caseId', 7);
    fixture.componentRef.setInput('suspects', options.suspects ?? suspects);
    fixture.componentRef.setInput('evidence', options.evidence ?? evidence);
    fixture.detectChanges();   // ngOnInit asks for the draft
  }

  async function settle() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Answers the GET the component sent when it opened. */
  async function load(draft: Solution) {
    http.expectOne({ method: 'GET', url: URL }).flush(draft);
    await settle();
  }

  const select = () => el().querySelector<HTMLSelectElement>('select')!;
  const boxes = () => Array.from(el().querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  const textarea = () => el().querySelector<HTMLTextAreaElement>('textarea')!;
  const submitButton = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (box: HTMLTextAreaElement, value: string) => {
    box.value = value;
    box.dispatchEvent(new Event('input'));
  };

  /** A valid form: Elena Vale, evidence E01 and E02, and an explanation. */
  function fillValid() {
    select().selectedIndex = 1;   // 0 is the "Choose a suspect" placeholder
    select().dispatchEvent(new Event('change'));
    boxes()[0].click();
    boxes()[1].click();
    type(textarea(), 'Her key tag opened the door at 22:40.');
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  // ---------- loading ----------

  it('asks for the draft of its case and prefills the form with it', async () => {
    await create();
    expect(el().textContent).toContain('Opening the solution file');

    await load(saved);

    expect(select().selectedIndex).toBe(1);   // Elena Vale
    expect(boxes().map((b) => b.checked)).toEqual([true, false]);   // E01 only
    expect(textarea().value).toBe('Her key tag opened the door at 22:40.');
  });

  it('an empty draft gives an empty form', async () => {
    await create();
    await load(empty);

    expect(select().selectedIndex).toBe(0);
    expect(boxes().every((b) => !b.checked)).toBe(true);
    expect(textarea().value).toBe('');
  });

  it('a refused load (403) shows the error and no form', async () => {
    await create();
    http.expectOne({ method: 'GET', url: URL }).flush(
      { detail: 'Only the author of this case or an admin can modify it' },
      { status: 403, statusText: 'Forbidden' },
    );
    await settle();

    expect(el().querySelector('.notice.error')?.textContent).toContain('Only the author of this case or an admin');
    expect(el().querySelector('form')).toBeNull();
  });

  // ---------- the checklist and the stamp ----------

  it('lists what the server says is missing, and shows no stamp while something is missing', async () => {
    await create();
    await load({ ...empty, missing: ['At least 2 suspects (1 on file)', 'Solution saved'] });

    const items = Array.from(el().querySelectorAll('.todo li')).map((li) => li.textContent?.trim());
    expect(items).toEqual(['At least 2 suspects (1 on file)', 'Solution saved']);
    expect(el().querySelector('.stamp')).toBeNull();
  });

  it('shows the PLAYABLE stamp, and no checklist, when nothing is missing', async () => {
    await create();
    await load(saved);

    expect(el().querySelector('.stamp')?.textContent).toContain('Playable');
    expect(el().querySelector('.todo')).toBeNull();
  });

  it('with no suspect or no evidence, asks the author to add some instead of showing the form', async () => {
    await create({ suspects: [] });
    await load({ ...empty, missing: ['At least 2 suspects (0 on file)', 'Solution saved'] });

    expect(el().textContent).toContain('Add at least one suspect and one evidence item');
    expect(el().querySelector('form')).toBeNull();
  });

  // ---------- validation, like the backend ----------

  it('submitting an empty form sends nothing and shows what is wrong', async () => {
    await create();
    await load(empty);

    submitButton().click();
    fixture.detectChanges();

    http.expectNone((request) => request.method === 'PUT');
    expect(el().textContent).toContain('Choose at least one key evidence item.');
    expect(el().querySelectorAll('.error').length).toBeGreaterThanOrEqual(3);   // culprit, evidence, explanation
  });

  it('an explanation made only of spaces is refused', async () => {
    await create();
    await load(empty);
    fillValid();

    type(textarea(), '     ');
    submitButton().click();
    fixture.detectChanges();

    http.expectNone((request) => request.method === 'PUT');
    expect(el().textContent).toContain('This field is required.');
  });

  // ---------- saving ----------

  it('a valid form sends exactly the three fields with PUT', async () => {
    await create();
    await load(empty);
    fillValid();

    submitButton().click();

    const req = http.expectOne({ method: 'PUT', url: URL });
    expect(req.request.body).toEqual({
      culpritSuspectId: 3,
      keyEvidenceIds: [10, 11],
      explanation: 'Her key tag opened the door at 22:40.',
    });
    req.flush(saved);
  });

  it('after a save: says so, updates the checklist from the answer, and emits the new draft', async () => {
    await create();
    await load(empty);
    let emitted: Solution | undefined;
    fixture.componentInstance.saved.subscribe((s) => (emitted = s));
    fillValid();

    submitButton().click();
    http.expectOne({ method: 'PUT', url: URL }).flush(saved);
    await settle();

    expect(el().textContent).toContain('Solution saved.');
    expect(el().querySelector('.stamp')).not.toBeNull();   // the answer says nothing is missing any more
    expect(el().querySelector('.todo')).toBeNull();
    expect(emitted).toEqual(saved);
  });

  it('editing the form again hides "Solution saved."', async () => {
    await create();
    await load(empty);
    fillValid();
    submitButton().click();
    http.expectOne({ method: 'PUT', url: URL }).flush(saved);
    await settle();
    expect(el().textContent).toContain('Solution saved.');

    type(textarea(), 'A better explanation.');
    fixture.detectChanges();

    expect(el().textContent).not.toContain('Solution saved.');
  });

  it('a refused save (400) shows the message of the API, not "saved", and lets the author try again', async () => {
    await create();
    await load(empty);
    fillValid();

    submitButton().click();
    http.expectOne({ method: 'PUT', url: URL }).flush(
      { detail: 'The culprit does not belong to this case' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(el().querySelector('.notice.error')?.textContent).toContain('The culprit does not belong to this case');
    expect(el().textContent).not.toContain('Solution saved.');
    expect(submitButton().disabled).toBe(false);
  });

  it('while saving the button is off, and a second submit sends nothing', async () => {
    await create();
    await load(empty);
    fillValid();

    submitButton().click();
    fixture.detectChanges();
    const first = http.expectOne({ method: 'PUT', url: URL });
    expect(submitButton().disabled).toBe(true);

    el().querySelector('form')!.dispatchEvent(new Event('submit'));   // e.g. Enter pressed in a field
    http.expectNone((request) => request.method === 'PUT');
    first.flush(saved);
  });

  // ---------- the checklist stays true when the page changes ----------

  it('asks again when an evidence item is added, and keeps what the author typed', async () => {
    await create();
    await load(empty);
    type(textarea(), 'Work in progress, not saved yet.');

    fixture.componentRef.setInput('evidence', [...evidence, exhibit(12, 'E03', 'Torn glove')]);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: URL }).flush({ ...empty, explanation: 'Text from the server', missing: ['Solution saved', 'Something new'] });
    await settle();

    expect(Array.from(el().querySelectorAll('.todo li')).map((li) => li.textContent?.trim())).toEqual(['Solution saved', 'Something new']);
    expect(textarea().value).toBe('Work in progress, not saved yet.');   // the checklist moved, the form did not
  });
});
