import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
} from '@angular/core';
import { HeatmapComponent } from '../features/heatmap/heatmap.component';
import { MarketInsightsComponent } from '../features/market-insights/market-insights.component';
import { NewMarketsComponent } from '../features/new-markets/new-markets.component';
import { ZipInsightsComponent } from '../features/zip-insights/zip-insights.component';
import { prototypeSettings } from '../shared/prototype-settings';

/* Each card and page on its own, like the prototype canvas's component artboards. Same ?theme / ?data / ?states settings. */

function themed() {
  const s = prototypeSettings();
  const doc = inject(DOCUMENT);
  const attr = computed(() => (s.theme() === 'Dark' ? 'dark' : 'light'));
  effect(() => doc.documentElement.setAttribute('data-theme', attr()));
  return s;
}

const frame = `.frame { padding: var(--gutter); background: var(--surface-page); min-height: 100vh; box-sizing: border-box; }
  @media (max-width: 479px) { .frame { padding: var(--space-4); } }
  .narrow { max-width: 880px; } .wide { max-width: 1280px; }`;

@Component({
  selector: 'app-heatmap-page',
  imports: [HeatmapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="frame">
    <div class="narrow">
      <app-heatmap [theme]="s.theme()" [empty]="s.empty()" [multiState]="s.multiState()" />
    </div>
  </div>`,
  styles: frame,
})
export class HeatmapPage {
  protected readonly s = themed();
}

@Component({
  selector: 'app-new-markets-page',
  imports: [NewMarketsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="frame">
    <div class="narrow"><app-new-markets [theme]="s.theme()" /></div>
  </div>`,
  styles: frame,
})
export class NewMarketsPage {
  protected readonly s = themed();
}

@Component({
  selector: 'app-zip-insights-page',
  imports: [ZipInsightsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="frame">
    <div class="wide"><app-zip-insights [theme]="s.theme()" /></div>
  </div>`,
  styles: frame,
})
export class ZipInsightsPage {
  protected readonly s = themed();
}

@Component({
  selector: 'app-market-insights-page',
  imports: [MarketInsightsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="frame">
    <div class="wide"><app-market-insights [theme]="s.theme()" /></div>
  </div>`,
  styles: frame,
})
export class MarketInsightsPage {
  protected readonly s = themed();
}
