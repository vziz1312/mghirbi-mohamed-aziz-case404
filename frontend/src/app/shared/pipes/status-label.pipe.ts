import { Pipe, PipeTransform } from '@angular/core';
import { CaseStatus } from '../../core/models/case-file.model';

const LABELS: Record<CaseStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  CLOSED: 'Closed',
};

/** Custom pipe: "IN_PROGRESS" → "In progress". */
@Pipe({ name: 'statusLabel' })
export class StatusLabelPipe implements PipeTransform {
  transform(status: CaseStatus | null | undefined): string {
    return status ? LABELS[status] : '';
  }
}
