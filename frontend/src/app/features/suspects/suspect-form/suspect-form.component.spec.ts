import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Suspect } from '../../../core/models/suspect.model';
import { SuspectFormComponent } from './suspect-form.component';

/** Stands in for the manager page, where the form goes after a successful save. */
@Component({ template: '' })
class BlankComponent {}

const elena: Suspect = {
  id: 5,
  caseId: 3,
  name: 'Elena Vale',
  role: 'Assistant',
  age: 34,
  connection: null,
  description: null,
  statement: 'I left at ten. I went home.',   // the old single text, kept on one line
  statements: [
    { id: 100, position: 0, text: 'I left at ten.' },
    { id: 101, position: 1, text: 'I went home.' },
  ],
};

describe('SuspectFormComponent', () => {
  let http: HttpTestingController;
  let el: HTMLElement;

  async function open(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'suspects/:id/edit', component: SuspectFormComponent },
          { path: 'cases/:caseId/suspects/new', component: SuspectFormComponent },
          { path: 'cases/:caseId/manage', component: BlankComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    el = harness.routeNativeElement as HTMLElement;
    return harness;
  }

  afterEach(() => http.verify());

  const statementBox = () => el.querySelector<HTMLTextAreaElement>('textarea[formControlName="statement"]')!;
  const type = (box: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    box.value = value;
    box.dispatchEvent(new Event('input'));
  };
  const submit = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();

  async function openEdit(suspect: Suspect = elena) {
    const harness = await open('/suspects/5/edit');
    http.expectOne('/api/suspects/5').flush(suspect);
    await harness.fixture.whenStable();
    harness.detectChanges();
    return harness;
  }

  it('says that a statement is one sentence per line', async () => {
    await open('/cases/3/suspects/new');

    expect(el.textContent).toContain('One sentence per line');
  });

  it('edit mode prefills the statement from the rows, one per line', async () => {
    await openEdit();

    expect(statementBox().value).toBe('I left at ten.\nI went home.');
  });

  it('edit mode falls back to the old text when the suspect has no rows yet', async () => {
    await openEdit({ ...elena, statements: [], statement: 'Made before rows existed.' });

    expect(statementBox().value).toBe('Made before rows existed.');
  });

  it('saving without touching the statement sends the same lines back, so the server changes nothing', async () => {
    await openEdit();

    submit();

    const req = http.expectOne('/api/suspects/5');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.statement).toBe('I left at ten.\nI went home.');
    req.flush(elena);
  });

  it('emptying the box sends an empty string, never null (null would mean "leave it alone")', async () => {
    await openEdit();

    type(statementBox(), '');
    submit();

    const req = http.expectOne('/api/suspects/5');
    expect(req.request.body.statement).toBe('');
    expect(req.request.body.statement).not.toBeNull();
    req.flush({ ...elena, statement: null, statements: [] });
  });

  it('add mode sends the typed lines to POST /api/suspects', async () => {
    await open('/cases/3/suspects/new');

    type(el.querySelector<HTMLInputElement>('input[formControlName="name"]')!, 'Victor Hale');
    type(el.querySelector<HTMLInputElement>('input[formControlName="role"]')!, 'Business Partner');
    type(statementBox(), 'I was at the club.\nI took a cab home.');
    submit();

    const req = http.expectOne('/api/suspects');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      caseId: 3,
      name: 'Victor Hale',
      role: 'Business Partner',
      statement: 'I was at the club.\nI took a cab home.',
    });
    req.flush({ ...elena, id: 9, caseId: 3, name: 'Victor Hale' });
  });

  it('if the suspect could not be loaded, saving sends nothing (a blank form must never wipe a testimony)', async () => {
    const harness = await open('/suspects/5/edit');
    http.expectOne('/api/suspects/5').flush({ detail: 'Suspect 5 not found' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();
    harness.detectChanges();

    type(el.querySelector<HTMLInputElement>('input[formControlName="name"]')!, 'Somebody');
    type(el.querySelector<HTMLInputElement>('input[formControlName="role"]')!, 'Somebody else');
    submit();

    http.expectNone((request) => request.method === 'PUT');
    expect(el.querySelector('.notice.error')?.textContent).toContain('not found');
  });
});
