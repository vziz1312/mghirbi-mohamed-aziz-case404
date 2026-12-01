import { TestBed } from '@angular/core/testing';
import { AVATAR_PRESETS } from '../../../core/models/avatar';
import { AvatarPickerComponent } from './avatar-picker.component';

describe('AvatarPickerComponent', () => {
  function setup(selected: string | null = null) {
    const fixture = TestBed.createComponent(AvatarPickerComponent);
    fixture.componentRef.setInput('selected', selected);
    fixture.componentRef.setInput('initial', 'N');
    fixture.detectChanges();
    const changes: (string | null)[] = [];
    fixture.componentInstance.selectedChange.subscribe((key) => changes.push(key));
    const el = fixture.nativeElement as HTMLElement;
    const radios = () => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    return { fixture, el, radios, changes };
  }

  it('is a labelled group of native radio buttons: the Initial option plus the 8 glyphs, one shared name', () => {
    const { el, radios } = setup();

    expect(el.querySelector('fieldset legend')?.textContent).toContain('Avatar');
    expect(radios().length).toBe(1 + AVATAR_PRESETS.length);
    // The same name is what makes the browser move the choice with the arrow keys and Tab through the group once
    expect(new Set(radios().map((r) => r.name))).toEqual(new Set(['avatar']));
  });

  it('gives every option a readable name (its caption), in the markup order Initial first', () => {
    const { el } = setup();

    const captions = Array.from(el.querySelectorAll('label .caption')).map((c) => c.textContent?.trim());
    expect(captions).toEqual(['Initial', ...AVATAR_PRESETS.map((p) => p.label)]);
  });

  it('checks the Initial option when nothing is selected', () => {
    const { radios } = setup(null);

    expect(radios().map((r) => r.checked)).toEqual([true, ...AVATAR_PRESETS.map(() => false)]);
  });

  it('checks the option of the selected key, and only that one', () => {
    const { radios } = setup('lantern');

    const checked = radios().filter((r) => r.checked);
    expect(checked.length).toBe(1);
    expect(checked[0].value).toBe('lantern');
  });

  it('emits the key when a glyph is chosen (a click is what Space does on a focused radio)', () => {
    const { radios, changes } = setup();

    radios()[3].click();   // Initial, magnifier, fedora, key

    expect(changes).toEqual(['key']);
  });

  it('emits null when the Initial option is chosen', () => {
    const { radios, changes } = setup('stamp');

    radios()[0].click();

    expect(changes).toEqual([null]);
  });

  it('follows the arrow keys: the browser checks the next radio and fires "change", which is what is listened to', () => {
    // jsdom does not move a radio group with the arrow keys, so the browser's result is simulated: the next
    // radio becomes checked and a change event is fired on it. The picker only has to report it.
    const { radios, changes } = setup('magnifier');

    const next = radios()[2];   // fedora
    next.checked = true;
    next.dispatchEvent(new Event('change', { bubbles: true }));

    expect(changes).toEqual(['fedora']);
  });

  it('keeps every radio in the Tab order and shows the glyph in each tile', () => {
    const { el, radios } = setup();

    for (const radio of radios()) {
      expect(radio.tabIndex).not.toBe(-1);
      expect(radio.disabled).toBe(false);
    }
    expect(el.querySelectorAll('.tile svg').length).toBe(AVATAR_PRESETS.length);
    expect(el.querySelector('.tile .initial')?.textContent?.trim()).toBe('N');
  });

  it('uses the name it is given, so a second picker on a page does not share the group', () => {
    const fixture = TestBed.createComponent(AvatarPickerComponent);
    fixture.componentRef.setInput('name', 'other-avatar');
    fixture.detectChanges();

    const names = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input')).map((r) => r.name);
    expect(new Set(names)).toEqual(new Set(['other-avatar']));
  });
});
