import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Evidence } from '../../../core/models/evidence.model';
import { EvidenceFormComponent } from './evidence-form.component';

/** Stands in for the manager page, where the form goes after a successful save. */
@Component({ template: '' })
class BlankComponent {}

const camera: Evidence = {
  id: 11, caseId: 3, code: 'E06', name: 'Vintage Camera', description: 'On the desk.',
  forensicFindings: 'One print.', type: 'DOCUMENT', content: { text: 'read-only' },
};

type FieldName = 'code' | 'name' | 'description' | 'forensicFindings';
const typed: Record<FieldName, string> = {
  code: 'E06', name: 'Vintage Camera', description: 'On the desk.', forensicFindings: 'One print.',
};

/**
 * These specs describe what the form does, not how it looks: they find fields by formControlName,
 * so a restyle must leave them green.
 */
describe('EvidenceFormComponent', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  async function open(url = '/cases/3/evidence/new') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'cases/:caseId/evidence/new', component: EvidenceFormComponent },
          { path: 'evidence/:id/edit', component: EvidenceFormComponent },
          { path: 'cases/:caseId/manage', component: BlankComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    el = harness.routeNativeElement as HTMLElement;
  }

  async function openEdit(loaded: Evidence = camera) {
    await open('/evidence/11/edit');
    http.expectOne({ method: 'GET', url: '/api/evidence/11' }).flush(loaded);
    await settle();
  }

  async function settle() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  afterEach(() => http.verify());

  const field = (name: FieldName) => el.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;

  function set(name: FieldName, value: string) {
    field(name).value = value;
    field(name).dispatchEvent(new Event('input'));
  }

  function fillAll(values: Record<FieldName, string> = typed) {
    for (const [name, value] of Object.entries(values)) {
      set(name as FieldName, value);
    }
  }

  const submitButton = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const submit = () => {
    submitButton().click();
    harness.detectChanges();
  };
  const errorOf = (name: FieldName) =>
    field(name).closest('app-form-field')?.querySelector('.error')?.textContent?.trim();
  const cancelHref = () =>
    Array.from(el.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Cancel')?.getAttribute('href');

  // ---------- what the validators block ----------

  it('an empty form sends nothing and marks the exhibit tag and the name', async () => {
    await open();

    submit();

    http.expectNone({ method: 'POST', url: '/api/evidence' });
    expect(errorOf('code')).toBe('This field is required.');
    expect(errorOf('name')).toBe('This field is required.');
    expect(errorOf('description')).toBeUndefined();
    expect(errorOf('forensicFindings')).toBeUndefined();
  });

  const refused: [FieldName, string, string][] = [
    ['code', 'E6', 'Letter E followed by 2 digits, for example E01.'],
    ['code', 'e06', 'Letter E followed by 2 digits, for example E01.'],
    ['code', 'A06', 'Letter E followed by 2 digits, for example E01.'],
    ['name', 'a'.repeat(121), 'At most 120 characters.'],
    ['description', 'a'.repeat(4001), 'At most 4000 characters.'],
    ['forensicFindings', 'a'.repeat(4001), 'At most 4000 characters.'],
  ];
  for (const [name, value, message] of refused) {
    it(`blocks a bad ${name} (${value.length} characters): "${message}"`, async () => {
      await open();
      fillAll();
      set(name, value);

      submit();

      http.expectNone({ method: 'POST', url: '/api/evidence' });
      expect(errorOf(name)).toBe(message);
    });
  }

  it('accepts every value at its limit', async () => {
    await open();
    fillAll({ code: 'E99', name: 'a'.repeat(120), description: 'a'.repeat(4000), forensicFindings: 'a'.repeat(4000) });

    submit();

    http.expectOne({ method: 'POST', url: '/api/evidence' }).flush(camera);
    await settle();
  });

  // ---------- what gets sent ----------

  it('creates with POST for the case of the URL, then goes back to its manager page', async () => {
    await open();
    fillAll();

    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/evidence' });
    expect(request.request.body).toEqual({ caseId: 3, ...typed });
    request.flush(camera);
    await settle();
    expect(TestBed.inject(Router).url).toBe('/cases/3/manage');
  });

  it('sends empty optional boxes as null', async () => {
    await open();
    fillAll({ ...typed, description: '', forensicFindings: '' });

    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/evidence' });
    expect(request.request.body).toEqual({ caseId: 3, code: 'E06', name: 'Vintage Camera', description: null, forensicFindings: null });
    request.flush(camera);
    await settle();
  });

  it('edit mode prefills the form, with missing texts as empty boxes', async () => {
    await openEdit({ ...camera, description: null, forensicFindings: null });

    expect(field('code').value).toBe('E06');
    expect(field('name').value).toBe('Vintage Camera');
    expect(field('description').value).toBe('');
    expect(field('forensicFindings').value).toBe('');
    expect(submitButton().textContent?.trim()).toBe('Save changes');
  });

  it('edit mode saves with PUT, keeps the case of the item and sends no type or content', async () => {
    await openEdit();
    set('name', 'Broken Camera');

    submit();

    const request = http.expectOne({ method: 'PUT', url: '/api/evidence/11' });
    expect(request.request.body).toEqual({ caseId: 3, ...typed, name: 'Broken Camera' });
    request.flush(camera);
    await settle();
    expect(TestBed.inject(Router).url).toBe('/cases/3/manage');
  });

  it('edit mode sends nothing before the item has loaded (its case is not known)', async () => {
    await open('/evidence/11/edit');
    fillAll();

    submit();

    http.expectNone({ method: 'PUT', url: '/api/evidence/11' });
    expect(cancelHref()).toBe('/cases');
    http.expectOne('/api/evidence/11').flush(camera);
    await settle();
  });

  it('while saving the button is off', async () => {
    await open();
    fillAll();

    submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent?.trim()).toBe('Saving…');
    http.expectOne({ method: 'POST', url: '/api/evidence' }).flush(camera);
    await settle();
  });

  it('a refused save shows the message of the API and lets the author try again', async () => {
    await open();
    fillAll();
    submit();

    http.expectOne({ method: 'POST', url: '/api/evidence' })
      .flush({ detail: 'You cannot change this case' }, { status: 403, statusText: 'Forbidden' });
    await settle();

    expect(el.querySelector('[role="alert"].notice')?.textContent).toContain('You cannot change this case');
    expect(submitButton().textContent?.trim()).toBe('Log evidence');
    expect(submitButton().disabled).toBe(false);
  });

  it('Cancel goes back to the manager page of the case', async () => {
    await open();

    expect(cancelHref()).toBe('/cases/3/manage');
  });
});
