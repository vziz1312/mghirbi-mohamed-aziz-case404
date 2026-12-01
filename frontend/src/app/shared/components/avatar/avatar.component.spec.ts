import { TestBed } from '@angular/core/testing';
import { AVATAR_PRESETS } from '../../../core/models/avatar';
import { AvatarComponent } from './avatar.component';

describe('AvatarComponent', () => {
  function show(inputs: { glyph?: string | null; initial?: string }) {
    const fixture = TestBed.createComponent(AvatarComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws the paths of the chosen glyph, and no initial', () => {
    const el = show({ glyph: 'magnifier', initial: 'N' });

    const paths = Array.from(el.querySelectorAll('svg path')).map((p) => p.getAttribute('d'));
    expect(paths).toEqual([...AVATAR_PRESETS.find((p) => p.key === 'magnifier')!.paths]);
    expect(el.querySelector('.initial')).toBeNull();
  });

  it('draws every preset', () => {
    for (const preset of AVATAR_PRESETS) {
      expect(show({ glyph: preset.key }).querySelectorAll('svg path').length, preset.key).toBe(preset.paths.length);
    }
  });

  it('shows the initial when there is no glyph', () => {
    const el = show({ glyph: null, initial: 'N' });

    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('.initial')?.textContent?.trim()).toBe('N');
  });

  it('shows the initial for an unknown key (never an empty badge, never markup from the key)', () => {
    const el = show({ glyph: '<img src=x onerror=alert(1)>', initial: 'N' });

    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.initial')?.textContent?.trim()).toBe('N');
  });

  it('is decorative: the glyph and the initial are hidden from screen readers', () => {
    expect(show({ glyph: 'key' }).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(show({ glyph: null, initial: 'N' }).querySelector('.initial')?.getAttribute('aria-hidden')).toBe('true');
  });
});
