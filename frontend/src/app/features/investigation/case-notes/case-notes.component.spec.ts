import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CaseNotesComponent } from './case-notes.component';

describe('CaseNotesComponent', () => {
  let fixture: ComponentFixture<CaseNotesComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const box = () => el().querySelector('textarea') as HTMLTextAreaElement;

  function show(username = 'nora', caseId = 1) {
    fixture = TestBed.createComponent(CaseNotesComponent);
    fixture.componentRef.setInput('username', username);
    fixture.componentRef.setInput('caseId', caseId);
    fixture.detectChanges();
  }

  function type(value: string) {
    box().value = value;
    box().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('has a label, the "Only you can see this" hint, and links them to the textarea', () => {
    show();

    expect(el().querySelector('label')?.getAttribute('for')).toBe(box().id);
    expect(el().textContent).toContain('Only you can see this');
    expect(box().getAttribute('aria-describedby')).toBe('case-notes-hint');
  });

  it('saves what is typed under a key made of the user and the case', () => {
    show('nora', 7);
    type('The key tag does not match.');

    expect(localStorage.getItem('case404.notes.nora.7')).toBe('The key tag does not match.');
  });

  it('shows the saved notes again when the page is reopened', () => {
    localStorage.setItem('case404.notes.nora.7', 'Check the alibi at 22:40.');
    show('nora', 7);

    expect(box().value).toBe('Check the alibi at 22:40.');
  });

  it('keeps notes apart per user and per case', () => {
    localStorage.setItem('case404.notes.nora.7', 'Nora, case 7');
    localStorage.setItem('case404.notes.sam.7', 'Sam, case 7');
    localStorage.setItem('case404.notes.nora.8', 'Nora, case 8');

    show('sam', 7);
    expect(box().value).toBe('Sam, case 7');

    fixture.componentRef.setInput('username', 'nora');
    fixture.componentRef.setInput('caseId', 8);
    fixture.detectChanges();
    expect(box().value).toBe('Nora, case 8');
  });

  it('still works, and says so, when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    show();
    type('Still typing');

    expect(box().value).toBe('Still typing');
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('blocked saving');
  });
});
