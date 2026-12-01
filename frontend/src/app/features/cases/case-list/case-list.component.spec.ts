import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { CaseListComponent } from './case-list.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: null, playable: true, ...overrides,
});

describe('CaseListComponent', () => {
  let fixture: ComponentFixture<CaseListComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('tbody tr'));

  /** Opens the page and answers GET /api/cases with the given cases. */
  function show(cases: CaseFile[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaseListComponent);
    fixture.detectChanges();
    http.expectOne('/api/cases').flush(cases);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('lists the cases with their title and reference', () => {
    show([made()]);

    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain('The Last Photograph');
    expect(rows()[0].textContent).toContain('CASE/001');
  });

  it('shows a Draft tag under the title of a case that is not playable', () => {
    show([made({ playable: false })]);

    expect(rows()[0].querySelector('app-draft-tag')?.textContent).toContain('Draft');
  });

  it('shows no Draft tag on a playable case', () => {
    show([made({ playable: true })]);

    expect(el().querySelector('app-draft-tag')).toBeNull();
  });

  it('tags only the drafts when playable and draft cases are mixed', () => {
    show([made({ id: 1, title: 'Finished one' }), made({ id: 2, title: 'Unfinished one', playable: false })]);

    expect(rows()[0].querySelector('app-draft-tag')).toBeNull();
    expect(rows()[1].querySelector('app-draft-tag')).not.toBeNull();
  });
});
