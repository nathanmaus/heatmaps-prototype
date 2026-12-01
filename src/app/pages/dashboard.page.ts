import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DsField, DsIconButton, DsOption, DsSelect } from '../ds';
import { HeatmapComponent } from '../features/heatmap/heatmap.component';
import { MarketInsightsComponent } from '../features/market-insights/market-insights.component';
import { NewMarketsComponent } from '../features/new-markets/new-markets.component';
import { ZipInsightsComponent } from '../features/zip-insights/zip-insights.component';
import { prototypeSettings } from '../shared/prototype-settings';
import type { DateRange, JobType } from '../shared/types';

/**
 * The Heatmaps page of the Director Dashboard: page-wide Job type and date filters, the Performance by zip code
 * card and the New markets card. A zip code's insights page or a county's market page replaces the header and both cards.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [
    DsField,
    DsSelect,
    DsIconButton,
    HeatmapComponent,
    NewMarketsComponent,
    ZipInsightsComponent,
    MarketInsightsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page" [attr.data-theme]="themeAttr()">
      <div class="column">
        @if (!detail() && !market()) {
          <header class="head">
            <div class="titles">
              <h1>Heatmaps</h1>
              <p>Last refreshed Mar 2, 2026 10:34 AM (CST)</p>
            </div>
            <div class="filters">
              <ds-field label="Job type" htmlFor="global-job-type" class="f-job">
                <ds-select
                  id="global-job-type"
                  [options]="jobOptions"
                  [value]="jobType()"
                  (valueChange)="jobType.set($any($event))"
                />
              </ds-field>
              <ds-field label="Global filter by date" htmlFor="global-date-filter" class="f-date">
                <ds-select
                  id="global-date-filter"
                  [options]="rangeOptions"
                  [value]="range()"
                  (valueChange)="range.set($any($event))"
                />
              </ds-field>
              <ds-icon-button
                icon="reload"
                label="Refresh dashboard"
                variant="outline"
                size="field"
              />
            </div>
          </header>
        }
        <!-- The cards stay mounted (hidden) while an insights page shows, so Back returns to them exactly as they were. -->
        <div [hidden]="!!detail() || !!market()">
          <app-heatmap
            [range]="range()"
            [jobType]="jobType()"
            [theme]="s.theme()"
            [empty]="s.empty()"
            [multiState]="s.multiState()"
            [resetKey]="resetKey()"
            (openZip)="openZip($event)"
          />
        </div>
        <div [hidden]="!!detail() || !!market()">
          <app-new-markets
            [theme]="s.theme()"
            [jobType]="jobType()"
            [resetKey]="resetKey()"
            (openCounty)="openCounty($event)"
          />
        </div>
        @if (market()) {
          <app-market-insights [detail]="market()" [theme]="s.theme()" (back)="market.set(null)" />
        }
        @if (detail()) {
          <app-zip-insights [detail]="detail()" [theme]="s.theme()" (back)="detail.set(null)" />
        }
      </div>
    </div>
  `,
  styles: `
    .page {
      min-height: 100vh;
      box-sizing: border-box;
      padding: var(--gutter);
      background: var(--surface-page);
      color: var(--text-body);
      font-family: var(--font-sans);
    }
    /* The page gutter steps down from 24px to 16px below 480px, as the gutter token says. */
    @media (max-width: 479px) {
      .page {
        padding: var(--space-4);
      }
    }
    .column {
      max-width: var(--container-max);
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--space-4) var(--space-6);
    }
    .titles {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      min-width: 0;
    }
    h1 {
      margin: 0;
      font: var(--type-h2);
      color: var(--text-strong);
    }
    .titles p {
      margin: 0;
      font: var(--type-body-sm);
      color: var(--text-muted);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--space-3);
    }
    .f-job {
      width: 200px;
    }
    .f-date {
      width: 240px;
    }
  `,
})
export class DashboardPage {
  protected readonly s = prototypeSettings();
  protected readonly themeAttr = computed(() => (this.s.theme() === 'Dark' ? 'dark' : 'light'));
  protected readonly range = signal<DateRange>('month');
  protected readonly jobType = signal<JobType>('all');
  protected readonly resetKey = signal(0);
  protected readonly detail = signal<unknown>(null);
  protected readonly market = signal<unknown>(null);

  protected readonly rangeOptions: DsOption[] = [
    { value: 'week', label: 'This week' },
    { value: 'month', label: 'This month' },
    { value: 'quarter', label: 'This quarter' },
    { value: 'year', label: 'This year' },
  ];
  protected readonly jobOptions: DsOption[] = [
    { value: 'all', label: 'All job types' },
    { value: 'solar', label: 'Solar' },
    { value: 'roofing', label: 'Roofing' },
    { value: 'battery', label: 'Battery' },
    { value: 'hvac', label: 'HVAC' },
  ];

  constructor() {
    const doc = inject(DOCUMENT);
    // The page background follows the theme too.
    effect(() => doc.documentElement.setAttribute('data-theme', this.themeAttr()));
    // Reset prototype (?reset=…): back to This month, All job types, and both cards' starting states.
    let first = true;
    effect(() => {
      this.s.reset();
      if (first) {
        first = false;
        return;
      }
      this.range.set('month');
      this.jobType.set('all');
      this.detail.set(null);
      this.market.set(null);
      this.resetKey.update((k) => k + 1);
    });
  }

  protected openZip(d: unknown) {
    this.detail.set(d);
    window.scrollTo(0, 0);
  }

  protected openCounty(d: unknown) {
    this.market.set(d);
    this.detail.set(null);
    window.scrollTo(0, 0);
  }
}
