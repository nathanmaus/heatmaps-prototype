import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DsButton, DsChartCard, DsField, DsIcon, DsSelect, DsTabs } from '../../ds';
import { bindLogic } from '../../shared/dc-logic';
import type { DateRange, JobType, Theme } from '../../shared/types';
import zipPaths from './data/zip-paths.json';
import { HeatmapLogic } from './heatmap.logic';

/**
 * Performance by zip code: a heatmap card with Net profit, Gross revenue, Proposal to install and Marketing views,
 * State and County filters, a ranked list, a table view with CSV export, and a tooltip. Selecting a zip code emits
 * its insights detail (`openZip`), which the dashboard shows as the zip code insights page.
 */
@Component({
  selector: 'app-heatmap',
  imports: [DsChartCard, DsTabs, DsField, DsSelect, DsIcon, DsButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './heatmap.component.html',
  styleUrl: './heatmap.component.css',
})
export class HeatmapComponent {
  readonly range = input<DateRange>('quarter');
  readonly jobType = input<JobType>('all');
  readonly theme = input<Theme>('Light');
  /** "No revenue yet": the empty state. */
  readonly empty = input(false);
  /** Show the State filter (only for orgs that work in more than one state). */
  readonly multiState = input(true);
  /** Bump to return the card to its starting state. */
  readonly resetKey = input(0);
  readonly openZip = output<unknown>();

  /** Census zip code (ZCTA) outlines, cropped to the map. */
  protected readonly zipPaths = zipPaths as { zip: string; d: string }[];
  private readonly logic = new HeatmapLogic();
  protected readonly view = bindLogic(
    this.logic,
    computed(() => ({
      range: this.range(),
      jobType: this.jobType(),
      theme: this.theme(),
      empty: this.empty(),
      multiState: this.multiState(),
      resetKey: this.resetKey(),
      onOpenZip: (d: unknown) => this.openZip.emit(d),
    })),
  );
}
