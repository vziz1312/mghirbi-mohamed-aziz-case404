import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Evidence, readEvidenceContent } from '../../../core/models/evidence.model';

/**
 * Reusable: shows the content of ONE exhibit, by type.
 *  TABLE / RECORD -> an accessible table (+ a note line), DOCUMENT -> the text,
 *  PHOTO -> the caption (and the image only when imageUrl exists).
 * The content always comes from the API through the `evidence` input, never from this file.
 * If the content does not match its type, a short message is shown instead of a broken view.
 */
@Component({
  selector: 'app-evidence-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './evidence-viewer.component.html',
  styleUrl: './evidence-viewer.component.scss',
})
export class EvidenceViewerComponent {
  readonly evidence = input.required<Evidence>();

  /** The typed content, or null when it cannot be displayed. */
  protected readonly view = computed(() => readEvidenceContent(this.evidence()));

  /**
   * Evidence written in the app has no type and no content, only a description and a forensic note.
   * It is not broken: the page shows what the author wrote instead of an error message.
   */
  protected readonly plain = computed(() => this.evidence().type === null && this.evidence().content === null);
}
