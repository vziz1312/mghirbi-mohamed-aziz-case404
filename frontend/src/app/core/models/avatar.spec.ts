import { AVATAR_PRESETS, avatarByKey, initialOf } from './avatar';

describe('avatar presets', () => {
  it('has exactly the 8 keys of the backend whitelist (AvatarPresets.java), in the same order', () => {
    // If a key is added or renamed here, the server must change too, or saving that avatar answers 400
    expect(AVATAR_PRESETS.map((preset) => preset.key)).toEqual([
      'magnifier',
      'fedora',
      'key',
      'lantern',
      'keyhole',
      'pocket-watch',
      'quill',
      'stamp',
    ]);
  });

  it('gives every preset a label and some path data made only of SVG path characters', () => {
    for (const preset of AVATAR_PRESETS) {
      expect(preset.label.length, preset.key).toBeGreaterThan(0);
      expect(preset.paths.length, preset.key).toBeGreaterThan(0);
      for (const d of preset.paths) {
        // Letters of the path commands, digits, dots, minus signs, commas and spaces: no markup can hide in here
        expect(d, preset.key).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/);
      }
    }
  });

  it('avatarByKey finds a preset, and returns undefined for null, undefined and unknown keys', () => {
    expect(avatarByKey('key')?.label).toBe('Key');
    expect(avatarByKey(null)).toBeUndefined();
    expect(avatarByKey(undefined)).toBeUndefined();
    expect(avatarByKey('not-a-glyph')).toBeUndefined();
    expect(avatarByKey('KEY')).toBeUndefined();
  });
});

describe('initialOf', () => {
  it('returns the first letter in capitals', () => {
    expect(initialOf('nora')).toBe('N');
    expect(initialOf('  nora vale')).toBe('N');
  });

  it('keeps a letter made of two code units whole', () => {
    expect(initialOf('\u{1D4D0}lice')).toBe('\u{1D4D0}');
  });

  it('returns an empty string for nothing', () => {
    expect(initialOf('')).toBe('');
    expect(initialOf('   ')).toBe('');
    expect(initialOf(null)).toBe('');
    expect(initialOf(undefined)).toBe('');
  });
});
