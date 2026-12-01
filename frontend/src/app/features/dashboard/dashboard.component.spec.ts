import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../core/models/case-file.model';
import { DashboardComponent } from './dashboard.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: null, playable: true, ...overrides,
});

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  /** Opens the page and answers GET /api/cases with the given cases. */
  function show(cases: CaseFile[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    http.expectOne('/api/cases').flush(cases);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('has the page heading and lists the cases that are not closed', () => {
    show([made(), made({ id: 2, code: '002', title: 'Closed Door', status: 'CLOSED' })]);

    expect(el().querySelector('h1')?.textContent).toContain('The desk, at a glance.');
    expect(el().textContent).toContain('The Last Photograph');
    expect(el().textContent).not.toContain('Closed Door');
  });

  it('a title typed by a user wraps anywhere, so a very long word cannot widen the list', () => {
    show([made({ title: 'A'.repeat(120) })]);
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\.title[^{]*\{[^}]*overflow-wrap\s*:\s*anywhere/);
  });
});
