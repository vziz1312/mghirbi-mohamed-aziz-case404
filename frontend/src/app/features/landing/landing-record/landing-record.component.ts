import { ChangeDetectionStrategy, Component } from '@angular/core';
import { recordLevels } from './record-pattern';

/**
 * "Your record" section: a sentence and a sample heatmap.
 * The heatmap is decorative: aria-hidden, a fixed pattern from recordLevels(), and no numbers, dates or
 * statistics, so it cannot be mistaken for real data. The real heatmap is on /profile.
 */
@Component({
  selector: 'app-landing-record',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-record.component.html',
  styleUrl: './landing-record.component.scss',
})
export class LandingRecordComponent {
  protected readonly cells = recordLevels();
}
