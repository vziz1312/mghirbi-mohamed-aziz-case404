import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Contradictions } from '../../../core/models/contradiction.model';
import { Evidence } from '../../../core/models/evidence.model';
import { Suspect } from '../../../core/models/suspect.model';
import { ContradictionEditorComponent } from './contradiction-editor.component';

const URL = '/api/cases/7/contradictions';

const suspect = (id: number, name: string, sentences: [number, string][]): Suspect => ({
  id, caseId: 7, name, role: 'Witness', age: null, connection: null, description: null,
  statement: sentences.map(([, text]) => text).join('\n') || null,
  statements: sentences.map(([sid, text], position) => ({ id: sid, position, text })),
});
const exhibit = (id: number, code: string, name: string): Evidence => ({
  id, caseId: 7, code, name, description: null, forensicFindings: null, type: null, content: null,
});

const suspects = [
  suspect(3, 'Elena Vale', [[30, 'I left the studio at 21:30.'], [31, 'I never had a key.']]),
  suspect(4, 'Victor Hale', [[40, 'I was home all night.']]),
  suspect(5, 'Nora Quill', []),   // said nothing: no group in the select
];
const evidence = [exhibit(10, 'E01', 'Studio door log'), exhibit(11, 'E02', 'Phone records')];

const answer = (...pairs: [number, number][]): Contradictions => ({
  contradictions: pairs.map(([statementId, evidenceId]) => ({ statementId, evidenceId })),
});

describe('ContradictionEditorComponent', () => {
  let fixture: ComponentFixture<ContradictionEditorComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function create(options: { suspects?: Suspect[]; evidence?: Evidence[] } = {}) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ContradictionEditorComponent);
    fixture.componentRef.setInput('caseId', 7);
    fixture.componentRef.setInput('suspects', options.suspects ?? suspects);
    fixture.componentRef.setInput('evidence', options.evidence ?? evidence);
    fixture.detectChanges();   // ngOnInit asks for the pairs
  }

  async function settle() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Answers the GET the component sent when it opened. */
  async function load(...pairs: [number, number][]) {
    http.expectOne({ method: 'GET', url: URL }).flush(answer(...pairs));
    await settle();
  }

  const sentenceSelect = () => el().querySelector<HTMLSelectElement>('select[formControlName="statementId"]')!;
  const evidenceSelect = () => el().querySelector<HTMLSelectElement>('select[formControlName="evidenceId"]')!;
  const addButton = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const rows = () => Array.from(el().querySelectorAll('li.pair'));
  const removeButtons = () => Array.from(el().querySelectorAll<HTMLButtonElement>('li.pair button'));

  function choose(select: HTMLSelectElement, label: string) {
    const index = Array.from(select.options).findIndex((o) => o.textContent?.includes(label));
    select.selectedIndex = index;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  // ---------- loading and the two empty states ----------

  it('asks for the pairs of its case and lists them as ruled rows, with the sentence and the evidence', async () => {
    await create();
    expect(el().textContent).toContain('Opening the contradiction file');

    await load([30, 11]);

    expect(rows().length).toBe(1);
    const text = rows()[0].textContent ?? '';
    expect(text).toContain('Elena Vale');
    expect(text).toContain('I left the studio at 21:30.');
    expect(text).toContain('E02');
    expect(text).toContain('Phone records');
  });

  it('shows the hint that flags already made are not touched', async () => {
    await create();
    await load();

    expect(el().textContent).toContain('Changes do not affect flags already made.');
  });

  it('with no pair yet, says that no player can make a correct flag, and still shows the form', async () => {
    await create();
    await load();

    expect(rows().length).toBe(0);
    expect(el().textContent).toContain('No contradiction on file');
    expect(el().textContent).toContain('no player can make a correct flag');
    expect(sentenceSelect()).not.toBeNull();
  });

  it('with no statement or no evidence, asks the author to add some instead of showing the form', async () => {
    await create({ suspects: [suspect(5, 'Nora Quill', [])] });
    await load();

    expect(el().textContent).toContain('Add a suspect with a statement and at least one evidence item');
    expect(el().querySelector('form')).toBeNull();
  });

  it('a refused load (403) shows the error', async () => {
    await create();
    http.expectOne({ method: 'GET', url: URL }).flush(
      { detail: 'Only the author of this case or an admin can modify it' },
      { status: 403, statusText: 'Forbidden' },
    );
    await settle();

    expect(el().querySelector('.notice.error')?.textContent).toContain('Only the author of this case or an admin');
  });

  // ---------- the two selects ----------

  it('the sentence select has one group per suspect that spoke, and shows each sentence', async () => {
    await create();
    await load();

    const groups = Array.from(sentenceSelect().querySelectorAll('optgroup')).map((g) => g.label);
    expect(groups).toEqual(['Elena Vale · Witness', 'Victor Hale · Witness']);   // Nora said nothing
    const options = Array.from(sentenceSelect().options).map((o) => o.textContent?.trim());
    expect(options).toEqual([
      'Choose a sentence', 'I left the studio at 21:30.', 'I never had a key.', 'I was home all night.',
    ]);
    expect(Array.from(evidenceSelect().options).map((o) => o.textContent?.trim())).toEqual([
      'Choose an evidence item', 'E01 · Studio door log', 'E02 · Phone records',
    ]);
  });

  // ---------- adding ----------

  it('adding with nothing chosen sends nothing and shows what is missing', async () => {
    await create();
    await load();

    addButton().click();
    fixture.detectChanges();

    http.expectNone((request) => request.method === 'PUT');
    expect(el().querySelectorAll('.error').length).toBeGreaterThanOrEqual(2);   // sentence, evidence
  });

  it('adding a pair saves the WHOLE list (the old pairs and the new one), then empties the selects', async () => {
    await create();
    await load([30, 11]);

    choose(sentenceSelect(), 'I never had a key.');
    choose(evidenceSelect(), 'E01');
    addButton().click();

    const req = http.expectOne({ method: 'PUT', url: URL });
    expect(req.request.body).toEqual({
      contradictions: [{ statementId: 30, evidenceId: 11 }, { statementId: 31, evidenceId: 10 }],
    });
    req.flush(answer([30, 11], [31, 10]));
    await settle();

    expect(rows().length).toBe(2);
    expect(el().textContent).toContain('Saved.');
    expect(sentenceSelect().selectedIndex).toBe(0);
    expect(evidenceSelect().selectedIndex).toBe(0);
  });

  it('a pair that is already listed is refused here: nothing is sent and the author is told', async () => {
    await create();
    await load([30, 11]);

    choose(sentenceSelect(), 'I left the studio at 21:30.');
    choose(evidenceSelect(), 'E02');
    addButton().click();
    fixture.detectChanges();

    http.expectNone((request) => request.method === 'PUT');
    expect(el().querySelector('.notice.error')?.textContent).toContain('This pair is already listed.');
    expect(rows().length).toBe(1);
  });

  it('a refused save (400) shows the message of the API and keeps the saved list', async () => {
    await create();
    await load([30, 11]);

    choose(sentenceSelect(), 'I never had a key.');
    choose(evidenceSelect(), 'E01');
    addButton().click();
    http.expectOne({ method: 'PUT', url: URL }).flush(
      { detail: 'Some statements or evidence items do not belong to this case' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(el().querySelector('.notice.error')?.textContent).toContain('do not belong to this case');
    expect(el().textContent).not.toContain('Saved.');
    expect(rows().length).toBe(1);               // still the saved list
    expect(addButton().disabled).toBe(false);    // the author can try again
  });

  it('while saving, the button is off and a second submit sends nothing', async () => {
    await create();
    await load();
    choose(sentenceSelect(), 'I never had a key.');
    choose(evidenceSelect(), 'E01');

    addButton().click();
    fixture.detectChanges();
    const first = http.expectOne({ method: 'PUT', url: URL });
    expect(addButton().disabled).toBe(true);

    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectNone((request) => request.method === 'PUT');
    first.flush(answer([31, 10]));
  });

  // ---------- removing ----------

  it('removing a pair saves the whole list without it', async () => {
    await create();
    await load([30, 11], [31, 10]);

    removeButtons()[0].click();

    const req = http.expectOne({ method: 'PUT', url: URL });
    expect(req.request.body).toEqual({ contradictions: [{ statementId: 31, evidenceId: 10 }] });
    req.flush(answer([31, 10]));
    await settle();

    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain('I never had a key.');
  });

  it('removing the last pair sends an empty list and brings the empty state back', async () => {
    await create();
    await load([30, 11]);

    removeButtons()[0].click();
    const req = http.expectOne({ method: 'PUT', url: URL });
    expect(req.request.body).toEqual({ contradictions: [] });
    req.flush(answer());
    await settle();

    expect(rows().length).toBe(0);
    expect(el().textContent).toContain('No contradiction on file');
  });

  // ---------- the page changes ----------

  it('asks for the list again when a sentence disappears (the server deleted its pairs)', async () => {
    await create();
    await load([30, 11], [40, 10]);

    // Victor's only sentence was removed on this page
    fixture.componentRef.setInput('suspects', [suspects[0], suspect(4, 'Victor Hale', []), suspects[2]]);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: URL }).flush(answer([30, 11]));
    await settle();

    expect(rows().length).toBe(1);
  });

  it('shows the CURRENT text of a rewritten sentence next to its pair', async () => {
    await create();
    await load([30, 11]);

    fixture.componentRef.setInput('suspects', [
      suspect(3, 'Elena Vale', [[30, 'I left at nine.'], [31, 'I never had a key.']]), suspects[1], suspects[2],
    ]);
    await settle();

    // Same statement id: the server keeps the pair, so there is nothing to reload. Only the text on screen moves.
    http.expectNone({ method: 'GET', url: URL });
    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain('I left at nine.');
    expect(rows()[0].textContent).not.toContain('I left the studio at 21:30.');
  });
});
