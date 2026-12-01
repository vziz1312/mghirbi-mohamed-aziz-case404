/**
 * The avatars a user can pick: small hand-drawn glyphs, no upload and no URL. The keys are the same 8
 * as the backend whitelist (AvatarPresets.java); a test pins them. Each glyph is a list of SVG path
 * strings on a 24x24 grid, drawn as outlines (stroke only, in the current text color).
 */
export interface AvatarPreset {
  key: string;
  label: string;
  /** SVG `d` attributes. They are bound with [attr.d], never injected as HTML. */
  paths: readonly string[];
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  {
    key: 'magnifier',
    label: 'Magnifier',
    paths: ['M16 10a6 6 0 1 1-12 0a6 6 0 0 1 12 0Z', 'M14.5 14.5 20 20', 'M7.5 9.5a2.8 2.8 0 0 1 2.5-2'],
  },
  {
    key: 'fedora',
    label: 'Fedora',
    paths: [
      'M3 16.5c0-1.2 4-2.5 9-2.5s9 1.3 9 2.5-4 2.5-9 2.5-9-1.3-9-2.5Z',
      'M7 14.6 7.6 8.5C8 6.5 9.8 5.5 12 5.5s4 1 4.4 3L17 14.6',
      'M7.2 12.2c1.4.5 3 .8 4.8.8s3.4-.3 4.8-.8',
    ],
  },
  {
    key: 'key',
    label: 'Key',
    paths: ['M10.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z', 'M10.5 12H21', 'M18 12v3.5', 'M15 12v2.5'],
  },
  {
    key: 'lantern',
    label: 'Lantern',
    paths: [
      'M10 4.5a2 2 0 0 1 4 0',
      'M8.5 7h7',
      'M9 7v1.2c-1.6 1-2.5 2.6-2.5 4.3V17h11v-4.5c0-1.7-.9-3.3-2.5-4.3V7',
      'M5.5 17h13l-.8 3H6.3Z',
      'M12 10.5c1.3 1.2 1.7 2 1.7 2.8a1.7 1.7 0 0 1-3.4 0c0-.8.4-1.6 1.7-2.8Z',
    ],
  },
  {
    key: 'keyhole',
    label: 'Keyhole',
    paths: [
      'M6.5 3.5h11A1.5 1.5 0 0 1 19 5v14a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5Z',
      'M14.2 10a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0Z',
      'M11 12 10.2 16.5h3.6L13 12',
    ],
  },
  {
    key: 'pocket-watch',
    label: 'Pocket watch',
    paths: [
      'M19 13.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
      'M10.5 6.5V4h3v2.5',
      'M12 13.5V9.5',
      'M12 13.5l2.6 1.6',
    ],
  },
  {
    key: 'quill',
    label: 'Quill',
    paths: [
      'M19.5 4.5c-2.5-.5-7.5-.2-10.3 2.8-2 2.2-2.4 5.6-1.6 8.2 2.7.8 6-.2 8-2.4 2.8-3 4.4-6.6 3.9-8.6Z',
      'M5 20 19.5 4.5',
    ],
  },
  {
    key: 'stamp',
    label: 'Stamp',
    paths: [
      'M12 3.5c1.7 0 2.8 1.2 2.8 2.7 0 1.4-.7 2.2-1.3 3.3-.2.4-.3.8-.3 1.5h-2.4c0-.7-.1-1.1-.3-1.5-.6-1.1-1.3-1.9-1.3-3.3 0-1.5 1.1-2.7 2.8-2.7Z',
      'M6 11.5h12a1.5 1.5 0 0 1 1.5 1.5v2.5h-15V13A1.5 1.5 0 0 1 6 11.5Z',
      'M4.5 20.5h15',
    ],
  },
];

/** The preset for a key, or undefined for null, undefined or an unknown key (then the initial is shown). */
export function avatarByKey(key: string | null | undefined): AvatarPreset | undefined {
  return key == null ? undefined : AVATAR_PRESETS.find((preset) => preset.key === key);
}

/** First letter of a name in capitals. Array.from keeps a letter made of two code units whole. */
export function initialOf(name: string | null | undefined): string {
  return (Array.from((name ?? '').trim())[0] ?? '').toUpperCase();
}
