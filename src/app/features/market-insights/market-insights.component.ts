import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DsBadge, DsBarChart, DsButton, DsCard, DsChartCard, DsIcon, DsStatCard } from '../../ds';
import { bindLogic } from '../../shared/dc-logic';
import type { Theme } from '../../shared/types';
import { MarketInsightsLogic } from './market-insights.logic';

/**
 * County market page: fit score, reasons, location, stat cards, jobs per year by job type, utilities, permit
 * offices, incentives and requirements for one county. Without a `detail` it shows the example (San Bernardino County).
 */
@Component({
  selector: 'app-market-insights',
  imports: [DsButton, DsBadge, DsCard, DsIcon, DsStatCard, DsChartCard, DsBarChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './market-insights.component.html',
  styleUrl: './market-insights.component.css',
})
export class MarketInsightsComponent {
  readonly detail = input<unknown>(null);
  readonly theme = input<Theme>('Light');
  readonly back = output<void>();

  private readonly logic = new MarketInsightsLogic();
  protected readonly view = bindLogic(
    this.logic,
    computed(() => ({
      detail: this.detail(),
      theme: this.theme(),
      onBack: () => this.back.emit(),
    })),
  );
}
