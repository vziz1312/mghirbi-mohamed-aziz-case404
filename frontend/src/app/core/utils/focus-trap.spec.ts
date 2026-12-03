import { focusableIn, trapTab } from './focus-trap';

describe('focus trap', () => {
  let outside: HTMLButtonElement;
  let box: HTMLDivElement;

  const byId = (id: string) => document.getElementById(id) as HTMLElement;

  beforeEach(() => {
    outside = document.createElement('button');
    box = document.createElement('div');
    box.innerHTML = `
      <button id="one">One</button>
      <button disabled>Off</button>
      <a id="two" href="/cases">Two</a>
      <div hidden><button>Hidden</button></div>
      <button tabindex="-1">Skipped</button>
      <button id="three" aria-disabled="true">Three</button>
    `;
    document.body.append(outside, box); // focus only works on an element that is in the document
  });

  afterEach(() => {
    outside.remove();
    box.remove();
  });

  /** One Tab keydown. Returns the event, to see if the default action was stopped. */
  function tab(shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true });
    trapTab(event, box);
    return event;
  }

  it('lists the reachable controls in page order; aria-disabled stays reachable', () => {
    expect(focusableIn(box).map((element) => element.id)).toEqual(['one', 'two', 'three']);
  });

  it('Tab on the last control goes to the first', () => {
    byId('three').focus();

    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId('one'));
  });

  it('Shift+Tab on the first control goes to the last', () => {
    byId('one').focus();

    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId('three'));
  });

  it('leaves Tab to the browser from a control in the middle, both ways', () => {
    byId('two').focus();

    expect(tab().defaultPrevented).toBe(false);
    expect(tab(true).defaultPrevented).toBe(false);
  });

  it('brings the focus back in from outside: first with Tab, last with Shift+Tab', () => {
    outside.focus();
    tab();
    expect(document.activeElement).toBe(byId('one'));

    outside.focus();
    tab(true);
    expect(document.activeElement).toBe(byId('three'));
  });

  it('stops Tab when there is no control at all', () => {
    box.innerHTML = '<p>Nothing to reach.</p>';

    expect(tab().defaultPrevented).toBe(true);
  });
});
