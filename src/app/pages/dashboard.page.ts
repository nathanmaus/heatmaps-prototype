import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  Injector,
  afterNextRender,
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

/** Match --duration-slow (in) and --duration-base (out), used by the slide animations below. */
const SLIDE_IN_MS = 380;
const SLIDE_OUT_MS = 220;
const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * The Heatmaps page of the Director Dashboard: page-wide Job type and date filters, the Performance by zip code
 * card and the New markets card. A zip code's insights page or a county's market page slides in from the right over
 * the header and both cards, and Back slides it out to the right.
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
    <div class="stage" [attr.data-theme]="themeAttr()">
      <!-- The dashboard stays mounted while a page is open, so Back returns to it exactly as it was.
           It is only hidden once a page has finished sliding in. -->
      <div class="page layer" [hidden]="phase() === 'open'">
        <div class="column">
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
          <app-heatmap
            [range]="range()"
            [jobType]="jobType()"
            [theme]="s.theme()"
            [empty]="s.empty()"
            [multiState]="s.multiState()"
            [resetKey]="resetKey()"
            (openZip)="openPage({ detail: $event })"
          />
          <app-new-markets
            [theme]="s.theme()"
            [jobType]="jobType()"
            [resetKey]="resetKey()"
            (openCounty)="openPage({ market: $event })"
          />
        </div>
      </div>
      @if (detail() || market()) {
        <div
          class="page layer detail"
          [class.slide-in]="phase() === 'in'"
          [class.slide-out]="phase() === 'out'"
        >
          <div class="column">
            @if (market()) {
              <app-market-insights [detail]="market()" [theme]="s.theme()" (back)="closePage()" />
            }
            @if (detail()) {
              <app-zip-insights [detail]="detail()" [theme]="s.theme()" (back)="closePage()" />
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    /* The dashboard and an open page share one grid cell, so a page can slide over the dashboard.
       overflow-x: clip keeps the slide from adding a horizontal scrollbar. */
    .stage {
      display: grid;
      min-height: 100vh;
      overflow-x: clip;
      background: var(--surface-page);
    }
    .layer {
      grid-area: 1 / 1;
      min-width: 0;
      /* Each layer is its own stacking context, so nothing in the dashboard (like a map tooltip) shows over a page. */
      isolation: isolate;
    }
    .layer[hidden] {
      display: none;
    }
    .detail {
      z-index: 1;
      box-shadow: var(--shadow-md);
    }
    /* Page transitions: a zip's insights page or a county's market page slides in from the right
       (--duration-slow, --ease-out, so it settles); Back slides it out to the right (--duration-base,
       --ease-in, so it gets out of the way quickly). No movement with reduced motion. */
    @keyframes slide-in {
      from {
        transform: translateX(100%);
      }
      to {
        transform: none;
      }
    }
    @keyframes slide-out {
      from {
        transform: none;
      }
      to {
        transform: translateX(100%);
      }
    }
    .slide-in {
      animation: slide-in var(--duration-slow) var(--ease-out) both;
    }
    .slide-out {
      animation: slide-out var(--duration-base) var(--ease-in) both;
      pointer-events: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .slide-in,
      .slide-out {
        animation: none;
      }
    }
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
  protected readonly range = signal<DateRange>('quarter');
  protected readonly jobType = signal<JobType>('all');
  protected readonly resetKey = signal(0);
  protected readonly detail = signal<unknown>(null);
  protected readonly market = signal<unknown>(null);
  /** null: dashboard. 'in': a page sliding in over it. 'open': page only. 'out': page sliding away. */
  protected readonly phase = signal<'in' | 'open' | 'out' | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private scrollY = 0;
  private readonly injector = inject(Injector);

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
      this.range.set('quarter');
      this.jobType.set('all');
      clearTimeout(this.timer);
      this.detail.set(null);
      this.market.set(null);
      this.phase.set(null);
      this.resetKey.update((k) => k + 1);
    });
  }

  /** Open a page: remember where the dashboard was scrolled, slide the page in, then hide the dashboard. */
  protected openPage(next: { detail?: unknown; market?: unknown }) {
    clearTimeout(this.timer);
    this.scrollY = window.scrollY;
    this.detail.set(next.detail ?? null);
    this.market.set(next.market ?? null);
    window.scrollTo(0, 0);
    if (reducedMotion()) {
      this.phase.set('open');
      return;
    }
    this.phase.set('in');
    this.timer = setTimeout(() => this.phase.set('open'), SLIDE_IN_MS);
  }

  /** Back: show the dashboard where it was, slide the page out to the right, then remove it. */
  protected closePage() {
    clearTimeout(this.timer);
    const done = () => {
      this.detail.set(null);
      this.market.set(null);
      this.phase.set(null);
    };
    const y = this.scrollY;
    if (reducedMotion()) {
      done();
    } else {
      this.phase.set('out');
      this.timer = setTimeout(done, SLIDE_OUT_MS);
    }
    // Once the dashboard is showing again, put it back where it was scrolled.
    afterNextRender(() => window.scrollTo(0, y), { injector: this.injector });
  }
}
