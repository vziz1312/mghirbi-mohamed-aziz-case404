import { TestBed } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  function render(status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED') {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.stamp') as HTMLElement;
  }

  it('shows a readable label for the status', () => {
    expect(render('IN_PROGRESS').textContent?.trim()).toBe('In progress');
  });

  it('exposes the status as a data attribute used for styling', () => {
    expect(render('CLOSED').getAttribute('data-status')).toBe('CLOSED');
  });
});
