import { ChangeDetectionStrategy, Component } from '@angular/core';

/** One note on the drawing. "statement" is a paper note, "evidence" is a dashed card. */
interface WallNote {
  id: string;
  kind: 'statement' | 'evidence';
  x: number;
  y: number;
  label: string;
  text: string;
  detail: string;
}

/**
 * A drawing of the detective wall: notes tied together with red string. It is decorative: aria-hidden,
 * and it is sample copy, not real data, so it shows no figures. The geometry is copied from the design file;
 * the colours live in the scss, as landing tokens.
 */
@Component({
  selector: 'app-landing-wall',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-wall.component.html',
  styleUrl: './landing-wall.component.scss',
})
export class LandingWallComponent {
  /** The four strings, as SVG path data. */
  protected readonly strings = [
    'M115 62 Q250 110 385 52',
    'M385 52 Q410 170 405 262',
    'M115 62 Q95 170 120 242',
    'M120 242 Q260 300 405 262',
  ];

  protected readonly notes: readonly WallNote[] = [
    { id: 'n1', kind: 'statement', x: 40, y: 62, label: 'STATEMENT', text: '“I was home all night.”', detail: 'Suspect 1' },
    { id: 'n2', kind: 'evidence', x: 310, y: 52, label: 'EVIDENCE E03', text: 'Torn photograph', detail: 'Found at the scene' },
    { id: 'n3', kind: 'statement', x: 45, y: 242, label: 'STATEMENT', text: '“I never saw him.”', detail: 'Suspect 2' },
    { id: 'n4', kind: 'evidence', x: 330, y: 262, label: 'EVIDENCE E07', text: 'Ticket stub', detail: 'Dated that night' },
  ];

  /** Where each string is pinned (the string ends). */
  protected readonly pins = [
    { x: 115, y: 62 },
    { x: 385, y: 52 },
    { x: 120, y: 242 },
    { x: 405, y: 262 },
  ];
}
