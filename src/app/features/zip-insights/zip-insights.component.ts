import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  DsBadge,
  DsBarChart,
  DsButton,
  DsCard,
  DsChartCard,
  DsFunnelChart,
  DsIcon,
  DsStatCard,
  DsTabs,
} from '../../ds';
import { bindLogic } from '../../shared/dc-logic';
import type { Theme } from '../../shared/types';
import { ZipInsightsLogic } from './zip-insights.logic';

/**
 * Zip code insights: why one zip code does better or worse than the average zip code, per view (Net profit,
 * Gross revenue, Proposal to install, Marketing): reasons, location, four stat cards and two charts.
 * Without a `detail` it shows the example (92867 · Orange).
 */
@Component({
  selector: 'app-zip-insights',
  imports: [
    DsButton,
    DsBadge,
    DsTabs,
    DsCard,
    DsIcon,
    DsStatCard,
    DsChartCard,
    DsFunnelChart,
    DsBarChart,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './zip-insights.component.html',
  styleUrl: './zip-insights.component.css',
})
export class ZipInsightsComponent {
  readonly detail = input<unknown>(null);
  readonly theme = input<Theme>('Light');
  readonly back = output<void>();

  private readonly logic = new ZipInsightsLogic();
  protected readonly view = bindLogic(
    this.logic,
    computed(() => ({
      detail: this.detail(),
      theme: this.theme(),
      onBack: () => this.back.emit(),
    })),
  );
}
