import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseService } from '../../core/services/case.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../shared/pipes/case-ref.pipe';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, CaseRefPipe, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  protected readonly caseService = inject(CaseService);

  /** Cases that are not closed yet. Recomputed whenever the case list changes. */
  protected readonly active = computed(() =>
    this.caseService.cases().filter((c) => c.status !== 'CLOSED'),
  );

  constructor() {
    this.caseService.load();
  }

  /** Called by the "Try again" button after a failed load. */
  protected retry(): void {
    this.caseService.load();
  }
}
