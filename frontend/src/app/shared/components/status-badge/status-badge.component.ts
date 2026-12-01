import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CaseStatus } from '../../../core/models/case-file.model';
import { StatusLabelPipe } from '../../pipes/status-label.pipe';

/** Reusable: shows a case status as a small rubber-stamp label. */
@Component({
  selector: 'app-status-badge',
  imports: [StatusLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="stamp" [attr.data-status]="status">{{ status | statusLabel }}</span>`,
  styles: `
    .stamp {
      display: inline-block;
      padding: 0.15rem 0.5rem;
      font-family: var(--font-sans);
      font-size: 0.66rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      white-space: nowrap;
      border: 1px solid currentColor;
      border-radius: 2px;
    }
    [data-status='OPEN'] { color: var(--stamp-text); }
    [data-status='IN_PROGRESS'] { color: var(--brass); }
    [data-status='CLOSED'] { color: var(--moss); }
  `,
})
export class StatusBadgeComponent {
  /** Input from the parent template: <app-status-badge [status]="case.status" /> */
  @Input({ required: true }) status!: CaseStatus;
}
