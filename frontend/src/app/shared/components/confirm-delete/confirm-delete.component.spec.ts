import { TestBed } from '@angular/core/testing';
import { ConfirmDeleteComponent } from './confirm-delete.component';

describe('ConfirmDeleteComponent', () => {
  function setup() {
    const fixture = TestBed.createComponent(ConfirmDeleteComponent);
    const confirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, confirmed };
  }

  it('does not emit when Delete is clicked, it asks first', () => {
    const { fixture, el, confirmed } = setup();

    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(el.textContent).toContain('Yes, delete');
    expect(confirmed).not.toHaveBeenCalled();
  });

  it('emits (confirmed) only after the user says yes', () => {
    const { fixture, el, confirmed } = setup();

    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelectorAll('button')[0] as HTMLButtonElement).click();

    expect(confirmed).toHaveBeenCalledTimes(1);
  });
});
