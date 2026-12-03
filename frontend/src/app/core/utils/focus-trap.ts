/**
 * Keeps the Tab key inside a modal dialog: aria-modal alone does not stop it.
 * It works with any number of controls, and reads them again at every key, so buttons that appear
 * or get disabled while the dialog is open are taken into account.
 */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The controls of `container` that Tab can reach, in the order of the page. */
export function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.closest('[hidden]') === null && element.getAttribute('tabindex') !== '-1',
  );
}

/**
 * Call it on every Tab and Shift+Tab keydown while the dialog is open.
 * From the last control Tab goes to the first, from the first Shift+Tab goes to the last, and from
 * outside the controls the focus comes back in. Between the two ends the browser moves it as usual.
 */
export function trapTab(event: KeyboardEvent, container: HTMLElement): void {
  const controls = focusableIn(container);
  if (controls.length === 0) {
    event.preventDefault();
    return;
  }
  const first = controls[0];
  const last = controls[controls.length - 1];
  const index = controls.indexOf(document.activeElement as HTMLElement);
  const leaving = event.shiftKey ? index === 0 : index === controls.length - 1;
  if (index === -1 || leaving) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}
