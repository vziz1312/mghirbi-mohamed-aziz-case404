import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseSolvedOverlayComponent } from './case-solved-overlay.component';

/** A page in small: a button that has the focus, and the overlay behind an @if, as the real page does it. */
@Component({
  imports: [CaseSolvedOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" id="before">Before</button>
    @if (show()) {
      <app-case-solved-overlay
        caseCode="001"
        caseTitle="The Last Photograph"
        [suspectCount]="4"
        [evidenceCount]="6"
        [attemptsUsed]="2"
        [maxAttempts]="3"
        (closed)="onClosed()"
      />
    }
  `,
})
class HostComponent {
  readonly show = signal(false);
  closedCount = 0;

  onClosed(): void {
    this.closedCount++;
    this.show.set(false);
  }
}

describe('CaseSolvedOverlayComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  const el = () => fixture.nativeElement as HTMLElement;
  const find = (selector: string) => el().querySelector(selector) as HTMLElement;
  const dialog = () => el().querySelector('[role="dialog"]');
  const backLink = () => find('a');
  const reviewButton = () => find('app-case-solved-overlay button');

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(el()); // focus only works on an element that is in the document
    await fixture.whenStable();
  });

  afterEach(() => el().remove());

  /** The player is on the "Before" button, then the overlay appears. */
  async function open() {
    find('#before').focus();
    fixture.componentInstance.show.set(true);
    await fixture.whenStable();
  }

  /** Presses a key on whatever has the focus. Returns the event, to see if the default action was stopped. */
  function press(key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
  }

  it('renders nothing while it is hidden', () => {
    expect(dialog()).toBeNull();
    expect(el().textContent).not.toContain('SOLVED');
  });

  it('shows the case reference, the title, the three rows and the attempts', async () => {
    await open();

    expect(find('.code').textContent?.trim()).toBe('CASE/001');
    expect(find('h2').textContent?.trim()).toBe('The Last Photograph');
    expect(find('h2').classList).toContain('user-title');
    const rows = Array.from(el().querySelectorAll('.rows > div')).map((row) => [
      row.querySelector('dt')?.textContent?.trim(),
      row.querySelector('dd')?.textContent?.trim(),
    ]);
    expect(rows).toEqual([['Suspects', '4'], ['Evidence', '6'], ['Accusation', 'Correct']]);
    expect(find('.result').textContent?.trim()).toBe('Solved in 2 of 3 attempts');
  });

  it('is a modal dialog named "Case solved", and the stamp is hidden from screen readers', async () => {
    await open();

    expect(dialog()?.getAttribute('aria-modal')).toBe('true');
    expect(dialog()?.getAttribute('aria-label')).toBe('Case solved');
    expect(find('.solved-stamp').getAttribute('aria-hidden')).toBe('true');
  });

  it('announces "Case solved" politely', async () => {
    await open();

    expect(find('[aria-live="polite"]').textContent?.trim()).toBe('Case solved');
  });

  it('"Back to cases" is a link to the catalog', async () => {
    await open();

    expect(backLink().textContent?.trim()).toBe('Back to cases');
    expect(backLink().getAttribute('href')).toBe('/cases');
  });

  it('puts the focus on "Back to cases" when it opens', async () => {
    await open();

    expect(document.activeElement).toBe(backLink());
  });

  it('emits closed on Escape and gives the focus back', async () => {
    await open();

    press('Escape');
    await fixture.whenStable();

    expect(fixture.componentInstance.closedCount).toBe(1);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(find('#before'));
  });

  it('hears Escape even when the focus has left the dialog', async () => {
    await open();
    backLink().blur(); // what a click on the backdrop does

    press('Escape');

    expect(fixture.componentInstance.closedCount).toBe(1);
  });

  it('emits closed on "Review the case" and gives the focus back', async () => {
    await open();
    expect(reviewButton().textContent?.trim()).toBe('Review the case');

    reviewButton().click();
    await fixture.whenStable();

    expect(fixture.componentInstance.closedCount).toBe(1);
    expect(document.activeElement).toBe(find('#before'));
  });

  it('Tab on the last control goes to the first', async () => {
    await open();
    reviewButton().focus();

    const event = press('Tab');

    expect(document.activeElement).toBe(backLink());
    expect(event.defaultPrevented).toBe(true);
  });

  it('Shift+Tab on the first control goes to the last', async () => {
    await open();

    const event = press('Tab', true);

    expect(document.activeElement).toBe(reviewButton());
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves Tab to the browser between the two controls', async () => {
    await open();

    const forward = press('Tab'); // first → last: the browser does it
    reviewButton().focus();
    const backward = press('Tab', true); // last → first: the browser does it

    expect(forward.defaultPrevented).toBe(false);
    expect(backward.defaultPrevented).toBe(false);
  });

  it('brings the focus back into the dialog when Tab is pressed from outside it', async () => {
    await open();
    backLink().blur();

    press('Tab');

    expect(document.activeElement).toBe(backLink());
  });

  it('stops listening to the document once it is destroyed (no leak)', async () => {
    await open();
    const overlay = fixture.debugElement.children.find((child) => child.name === 'app-case-solved-overlay')!
      .componentInstance;
    // The host listeners call these methods by name, so the spies see every call.
    const escape = vi.spyOn(overlay, 'onEscape').mockImplementation(() => {});
    const tab = vi.spyOn(overlay, 'onTab').mockImplementation(() => {});
    const shiftTab = vi.spyOn(overlay, 'onShiftTab').mockImplementation(() => {});
    const pressAll = () => {
      press('Escape');
      press('Tab');
      press('Tab', true);
    };

    pressAll();
    expect([escape.mock.calls.length, tab.mock.calls.length, shiftTab.mock.calls.length]).toEqual([1, 1, 1]);

    fixture.componentInstance.show.set(false);
    await fixture.whenStable();
    pressAll();
    expect([escape.mock.calls.length, tab.mock.calls.length, shiftTab.mock.calls.length]).toEqual([1, 1, 1]);
  });
});
