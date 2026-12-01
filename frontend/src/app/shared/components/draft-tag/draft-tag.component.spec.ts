import { TestBed } from '@angular/core/testing';
import { DraftTagComponent } from './draft-tag.component';

describe('DraftTagComponent', () => {
  function render(): HTMLElement {
    const fixture = TestBed.createComponent(DraftTagComponent);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.tag') as HTMLElement;
  }

  it('shows the word Draft', () => {
    expect(render().textContent).toContain('Draft');
  });

  it('starts with text for screen readers so the tag is not just a bare word', () => {
    expect(render().querySelector('.visually-hidden')?.textContent).toContain('Status:');
  });
});
