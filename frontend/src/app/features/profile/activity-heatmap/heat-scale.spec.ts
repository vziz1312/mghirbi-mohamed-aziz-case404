/**
 * The five colours of the heatmap must stay easy to tell apart. The global stylesheet is not loaded in unit tests,
 * so this spec repeats the values of --heat-0 to --heat-4 from styles.scss (and the tokens they are built from).
 * If you change one of them in styles.scss, change it here too: the numbers below then tell you if the scale still works.
 */
const INK_3 = '#26221c';
const STAMP = '#b3261e';
const STAMP_TEXT = '#e1524a';

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

/** color-mix(in srgb, fg p%, bg): each channel is a straight blend of the two colours. */
function mix(fg: string, bg: string, percent: number): Rgb {
  const [f, b] = [rgb(fg), rgb(bg)];
  return f.map((v, i) => (v * percent) / 100 + b[i] * (1 - percent / 100)) as Rgb;
}

/** Relative luminance (WCAG 2): how light a colour is to the eye, from 0 to 1. */
function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** How many times lighter the lighter colour is than the darker one (the WCAG contrast ratio). */
function ratio(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// --heat-0 ... --heat-4 of styles.scss
const levels: Rgb[] = [rgb(INK_3), mix(STAMP, INK_3, 42), mix(STAMP, INK_3, 72), rgb(STAMP), rgb(STAMP_TEXT)];
const steps = levels.slice(1).map((color, i) => ratio(color, levels[i]));

describe('heatmap colour scale', () => {
  it('each level is at least 1.3 times lighter than the one before it', () => {
    steps.forEach((step) => expect(step).toBeGreaterThanOrEqual(1.3));
  });

  it('has the steps of Group 5: about 1.34, 1.34, 1.35 and 1.71 (a browser rounds each colour to 8 bits: +-0.01)', () => {
    [1.34, 1.34, 1.35, 1.71].forEach((expected, i) => expect(steps[i]).toBeCloseTo(expected, 1));
  });

  it('level 4 is clearly apart from level 3 (that was the complaint: they were 1.24 apart)', () => {
    expect(steps[3]).toBeGreaterThan(1.5);
  });

  it('gets lighter at every level (never two levels in the wrong order)', () => {
    const lightness = levels.map(luminance);
    lightness.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(lightness[i]));
  });

  it('cannot be made of --stamp alone: even at 100 % it is only 2.42 times lighter than the empty square', () => {
    // 4 equal steps of at least 1.3 need 1.3^4 = 2.86 in total. This is why level 4 is the lighter --stamp-text.
    expect(ratio(rgb(STAMP), rgb(INK_3))).toBeLessThan(Math.pow(1.3, 4));
    expect(ratio(rgb(STAMP_TEXT), rgb(INK_3))).toBeGreaterThan(Math.pow(1.3, 4));
  });
});
