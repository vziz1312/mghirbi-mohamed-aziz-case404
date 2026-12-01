import { DatePipe, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CASE_STATUSES, CaseStatus } from '../../../core/models/case-file.model';
import { CaseService } from '../../../core/services/case.service';
import { DraftTagComponent } from '../../../shared/components/draft-tag/draft-tag.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';
import { StatusLabelPipe } from '../../../shared/pipes/status-label.pipe';

@Component({
  selector: 'app-case-list',
  imports: [RouterLink, FormsModule, DatePipe, TitleCasePipe, CaseRefPipe, StatusLabelPipe, StatusBadgeComponent, DraftTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-list.component.html',
  styleUrl: './case-list.component.scss',
})
export class CaseListComponent {
  protected readonly caseService = inject(CaseService);
  protected readonly statuses = CASE_STATUSES;

  // Filter state lives in signals...
  protected readonly search = signal('');
  protected readonly status = signal<CaseStatus | 'ALL'>('ALL');

  // ...and the visible rows are derived from them (and from the loaded cases).
  protected readonly filtered = computed(() => {
    const text = this.search().trim().toLowerCase();
    const status = this.status();
    return this.caseService.cases().filter((c) => {
      const matchesStatus = status === 'ALL' || c.status === status;
      const haystack = `${c.title} ${c.code} ${c.category} ${c.location} ${c.victimName}`.toLowerCase();
      return matchesStatus && haystack.includes(text);
    });
  });

  constructor() {
    this.caseService.load();
  }
}
