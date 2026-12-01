import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DsBadge, DsButton, DsChartCard, DsIcon, DsIconButton, DsTabs } from '../../ds';
import { bindLogic } from '../../shared/dc-logic';
import type { JobType, Theme } from '../../shared/types';
import { NewMarketsLogic } from './new-markets.logic';

/**
 * New markets: a zoomable map (United States, a state's counties, a county) scoring where to expand, with
 * Best fit / Ease of entry / Demand views, + and − zoom, drag to pan, a ranked list and a tooltip.
 * Selecting a county emits its market detail (`openCounty`), which the dashboard shows as the county market page.
 */
@Component({
  selector: 'app-new-markets',
  imports: [DsChartCard, DsTabs, DsButton, DsIcon, DsIconButton, DsBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './new-markets.component.html',
  styleUrl: './new-markets.component.css',
})
export class NewMarketsComponent {
  readonly theme = input<Theme>('Light');
  readonly jobType = input<JobType>('all');
  readonly resetKey = input(0);
  readonly openCounty = output<unknown>();

  private readonly logic = new NewMarketsLogic();
  protected readonly view = bindLogic(
    this.logic,
    computed(() => ({
      theme: this.theme(),
      jobType: this.jobType(),
      resetKey: this.resetKey(),
      onOpenCounty: (d: unknown) => this.openCounty.emit(d),
    })),
  );
}
