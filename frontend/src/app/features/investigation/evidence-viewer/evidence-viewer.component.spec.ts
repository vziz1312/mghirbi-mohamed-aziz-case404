import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence, EvidenceType } from '../../../core/models/evidence.model';
import { EvidenceViewerComponent } from './evidence-viewer.component';

const item = (type: EvidenceType | null, content: unknown): Evidence => ({
  id: 1, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type, content,
});

describe('EvidenceViewerComponent', () => {
  let fixture: ComponentFixture<EvidenceViewerComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  function show(evidence: Evidence) {
    fixture = TestBed.createComponent(EvidenceViewerComponent);
    fixture.componentRef.setInput('evidence', evidence);
    fixture.detectChanges();
  }

  const table = {
    columns: ['time', 'key_tag', 'event'],
    rows: [['22:05', '#3', 'exit'], ['22:40', '#2', 'entry']],
    note: 'Key tag #2 was issued to one person.',
  };

  it.each(['TABLE', 'RECORD'] as const)('%s renders an accessible table with the note line', (type) => {
    show(item(type, table));

    const headers = Array.from(el().querySelectorAll('th[scope="col"]')).map((h) => h.textContent?.trim());
    expect(headers).toEqual(['time', 'key_tag', 'event']);
    expect(el().querySelectorAll('tbody tr').length).toBe(2);
    expect(el().querySelector('tbody tr td')?.textContent).toBe('22:05');
    expect(el().querySelector('caption')?.textContent).toContain('Darkroom access log');
    expect(el().querySelector('.note')?.textContent).toContain('Key tag #2 was issued to one person.');
  });

  it('a table without a note shows no note line', () => {
    show(item('TABLE', { columns: ['a'], rows: [['1']] }));

    expect(el().querySelector('table')).not.toBeNull();
    expect(el().querySelector('.note')).toBeNull();
  });

  it('the scrollable table can be reached with the keyboard', () => {
    show(item('TABLE', table));

    expect(el().querySelector('[role="region"]')?.getAttribute('tabindex')).toBe('0');
  });

  it('DOCUMENT renders its text', () => {
    show(item('DOCUMENT', { text: 'The housing is cracked and the bulb is shattered.' }));

    expect(el().querySelector('.document')?.textContent).toBe('The housing is cracked and the bulb is shattered.');
    expect(el().querySelector('table')).toBeNull();
  });

  it('PHOTO with no imageUrl shows the caption and no image', () => {
    show(item('PHOTO', { caption: 'A reflection of a person in a pale coat.', imageUrl: null }));

    expect(el().querySelector('figcaption')?.textContent).toBe('A reflection of a person in a pale coat.');
    expect(el().querySelector('img')).toBeNull();
  });

  it('PHOTO with an imageUrl shows the image with the caption as its alt text', () => {
    show(item('PHOTO', { caption: 'A reflection.', imageUrl: '/img/frame.jpg' }));

    const img = el().querySelector('img');
    expect(img?.getAttribute('src')).toBe('/img/frame.jpg');
    expect(img?.getAttribute('alt')).toBe('A reflection.');
  });

  it('shows a message, not a broken view, when the content does not match the type', () => {
    show(item('DOCUMENT', { caption: 'wrong shape' }));
    expect(el().textContent).toContain('This exhibit cannot be displayed.');

    show(item(null, { text: 'old item without a type' }));
    expect(el().textContent).toContain('This exhibit cannot be displayed.');
  });

  it('shows what the API sent and nothing else', () => {
    show(item('DOCUMENT', { text: 'Text that only exists in this test.' }));

    expect(el().textContent).toContain('Text that only exists in this test.');
  });
});
