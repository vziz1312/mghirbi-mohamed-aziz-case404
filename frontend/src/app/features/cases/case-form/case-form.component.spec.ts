import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CaseFile, CaseInput } from '../../../core/models/case-file.model';
import { CaseFormComponent } from './case-form.component';

/** Stands in for the manager page, where the form goes after a successful save. */
@Component({ template: '' })
class BlankComponent {}

/** A valid case, as the author types it. */
const typed: CaseInput = {
  code: '042', title: 'The Last Photograph', category: 'Homicide', difficulty: 'HARD', status: 'IN_PROGRESS',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau',
  description: 'Found at dawn.',
};

const saved: CaseFile = {
  ...typed, id: 9, suspectCount: 0, evidenceCount: 0, authorUsername: 'nora', playable: false,
};

/** Today plus `days`, as yyyy-MM-dd (UTC, like the validator). */
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/**
 * These specs describe what the form does, not how it looks: they find fields by formControlName,
 * so a restyle must leave them green.
 */
describe('CaseFormComponent', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  async function open(url = '/cases/new') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'cases/new', component: CaseFormComponent },
          { path: 'cases/:id/edit', component: CaseFormComponent },
          { path: 'cases/:id/manage', component: BlankComponent },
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

  async function openEdit(loaded: CaseFile = saved) {
    await open('/cases/9/edit');
    http.expectOne({ method: 'GET', url: '/api/cases/9' }).flush(loaded);
    await settle();
  }

  async function settle() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  afterEach(() => http.verify());

  const field = <T extends HTMLElement = HTMLInputElement>(name: string) =>
    el.querySelector<T>(`[formControlName="${name}"]`)!;

  function set(name: keyof CaseInput, value: string) {
    const control = field<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(name);
    control.value = value;
    control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input'));
  }

  function fillAll(values: CaseInput = typed) {
    for (const [name, value] of Object.entries(values)) {
      set(name as keyof CaseInput, value ?? '');
    }
  }

  const submitButton = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const submit = () => {
    submitButton().click();
    harness.detectChanges();
  };
  /** The error under one field, or undefined. */
  const errorOf = (name: string) =>
    field(name).closest('app-form-field')?.querySelector('.error')?.textContent?.trim();
  const cancelHref = () =>
    Array.from(el.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Cancel')?.getAttribute('href');

  // ---------- what the validators block ----------

  it('a new case starts empty, with difficulty MEDIUM and status OPEN', async () => {
    await open();

    expect(field('title').value).toBe('');
    expect(field<HTMLSelectElement>('difficulty').value).toBe('MEDIUM');
    expect(field<HTMLSelectElement>('status').value).toBe('OPEN');
    expect(submitButton().textContent?.trim()).toBe('Open case');
  });

  it('an empty form sends nothing and marks every required field', async () => {
    await open();

    submit();

    http.expectNone({ method: 'POST', url: '/api/cases' });
    for (const name of ['code', 'title', 'category', 'location', 'incidentDate', 'victimName']) {
      expect(errorOf(name), name).toBe('This field is required.');
    }
    expect(errorOf('description')).toBeUndefined();
  });

  const refused: [keyof CaseInput, string, string][] = [
    ['code', '12', 'Exactly 3 digits, for example 001.'],
    ['code', 'A12', 'Exactly 3 digits, for example 001.'],
    ['title', 'a'.repeat(121), 'At most 120 characters.'],
    ['category', 'a'.repeat(61), 'At most 60 characters.'],
    ['location', 'a'.repeat(121), 'At most 120 characters.'],
    ['victimName', 'a'.repeat(121), 'At most 120 characters.'],
    ['description', 'a'.repeat(4001), 'At most 4000 characters.'],
    ['incidentDate', day(2), 'The date cannot be in the future.'],
  ];
  for (const [name, value, message] of refused) {
    it(`blocks a bad ${name} (${value.length} characters): "${message}"`, async () => {
      await open();
      fillAll();
      set(name, value);

      submit();

      http.expectNone({ method: 'POST', url: '/api/cases' });
      expect(errorOf(name)).toBe(message);
    });
  }

  it('accepts every value at its limit, with today as the incident date', async () => {
    await open();
    const atLimit: CaseInput = {
      ...typed, title: 'a'.repeat(120), category: 'a'.repeat(60), location: 'a'.repeat(120),
      victimName: 'a'.repeat(120), description: 'a'.repeat(4000), incidentDate: day(0),
    };
    fillAll(atLimit);

    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/cases' });
    expect(request.request.body).toEqual(atLimit);
    request.flush(saved);
    await settle();
  });

  // ---------- what gets sent ----------

  it('creates with POST, sending exactly the nine fields, then opens the manager page', async () => {
    await open();
    fillAll();

    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/cases' });
    expect(request.request.body).toEqual(typed);
    request.flush(saved);
    await settle();
    expect(TestBed.inject(Router).url).toBe('/cases/9/manage');
  });

  it('sends an empty summary as an empty string', async () => {
    await open();
    fillAll({ ...typed, description: '' });

    submit();

    const request = http.expectOne({ method: 'POST', url: '/api/cases' });
    expect(request.request.body.description).toBe('');
    request.flush(saved);
    await settle();
  });

  it('edit mode prefills the form from the case, with a missing summary as an empty box', async () => {
    await openEdit({ ...saved, description: null });

    for (const name of ['code', 'title', 'category', 'difficulty', 'status', 'location', 'incidentDate', 'victimName'] as const) {
      expect(field(name).value, name).toBe(typed[name]);
    }
    expect(field('description').value).toBe('');
    expect(submitButton().textContent?.trim()).toBe('Save changes');
  });

  it('edit mode saves with PUT, sending only the nine fields (no counts, author or playable)', async () => {
    await openEdit();
    set('title', 'A New Title');

    submit();

    const request = http.expectOne({ method: 'PUT', url: '/api/cases/9' });
    expect(request.request.body).toEqual({ ...typed, title: 'A New Title' });
    request.flush(saved);
    await settle();
    expect(TestBed.inject(Router).url).toBe('/cases/9/manage');
  });

  it('while saving the button is off', async () => {
    await open();
    fillAll();

    submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent?.trim()).toBe('Saving…');
    http.expectOne({ method: 'POST', url: '/api/cases' }).flush(saved);
    await settle();
  });

  it('a refused save shows the message of the API, keeps the text and lets the author try again', async () => {
    await open();
    fillAll();
    submit();

    http.expectOne({ method: 'POST', url: '/api/cases' })
      .flush({ detail: 'Case code 042 already exists' }, { status: 409, statusText: 'Conflict' });
    await settle();

    expect(el.querySelector('[role="alert"].notice')?.textContent).toContain('Case code 042 already exists');
    expect(field('title').value).toBe(typed.title);
    expect(submitButton().disabled).toBe(false);
  });

  it('a case that cannot be loaded shows the message of the API', async () => {
    await open('/cases/9/edit');

    http.expectOne('/api/cases/9').flush({ detail: 'Case 9 not found' }, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(el.querySelector('[role="alert"].notice')?.textContent).toContain('Case 9 not found');
  });

  it('Cancel goes back to the catalog', async () => {
    await open();

    expect(cancelHref()).toBe('/cases');
  });
});
