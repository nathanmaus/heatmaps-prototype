import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { DsCard } from '../card.component';
import { ChartTableData, DsChartTable } from './chart-parts.component';

/**
 * Angular port of the design system's ChartCard: title, optional headline value, the Chart / Table switch, then the plot.
 * Put an action (for example Export CSV) in the header with `<ds-button dsChartCardAction>`.
 *
 * Two changes from the React component, both noted as design system gaps in the README:
 * - `viewChange` reports which view is showing (the React card keeps it private, so the prototype watched clicks).
 * - The switch has equal 4px padding on all sides (44px track, 36px segments), as the prototype overrode it.
 */
@Component({
  selector: 'ds-chart-card',
  imports: [DsCard, DsChartTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ds-card padding="var(--space-5)" class="cc">
      @if (title() || table()) {
        <div class="head">
          <div class="titles">
            @if (title()) {
              <h3 class="title">{{ title() }}</h3>
            }
            @if (subtitle()) {
              <span class="sub">{{ subtitle() }}</span>
            }
            @if (value()) {
              <span class="value">{{ value() }}</span>
            }
          </div>
          <div class="actions">
            <ng-content select="[dsChartCardAction]" />
            @if (table()) {
              <div class="switch" role="group" aria-label="Chart view">
                <button
                  type="button"
                  [attr.aria-pressed]="view() === 'chart'"
                  (click)="setView('chart')"
                >
                  <span>Chart</span>
                </button>
                <button
                  type="button"
                  [attr.aria-pressed]="view() === 'table'"
                  (click)="setView('table')"
                >
                  <span>Table</span>
                </button>
              </div>
            }
          </div>
        </div>
      }
      @if (table() && view() === 'table') {
        <ds-chart-table [data]="table()!" [caption]="title()" />
      } @else {
        <ng-content />
      }
    </ds-card>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .cc {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
      min-width: 0;
    }
    .head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--space-3);
      flex-wrap: wrap;
    }
    .titles {
      display: grid;
      gap: var(--space-1);
      min-width: 0;
    }
    .title {
      margin: 0;
      font: var(--weight-semibold) var(--size-body-md)/var(--space-6) var(--font-sans);
      color: var(--text-strong);
    }
    .sub {
      font: var(--type-body-sm);
      color: var(--text-muted);
    }
    .value {
      font: var(--weight-bold) var(--size-h3)/var(--space-7) var(--font-mono);
      color: var(--text-strong);
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .switch {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      padding: var(--space-1);
      height: var(--control-height);
      box-sizing: border-box;
      border-radius: var(--radius-md);
      background: var(--surface-sunken);
      flex: none;
    }
    .switch button {
      appearance: none;
      border: 0;
      background: none;
      padding: 0;
      height: 36px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
    }
    .switch span {
      display: inline-flex;
      align-items: center;
      height: 36px;
      padding: 0 var(--space-3);
      border-radius: var(--radius-sm);
      font: var(--type-body-xs);
      font-weight: var(--weight-medium);
      color: var(--text-muted);
    }
    .switch button[aria-pressed='true'] span {
      background: var(--surface-card);
      color: var(--text-strong);
      box-shadow: var(--shadow-sm);
    }
    /* Phone: no Chart / Table switch. The chart gives the at-a-glance read; lists carry the exact numbers. */
    @media (max-width: 767px) {
      .switch {
        display: none;
      }
    }
  `,
})
export class DsChartCard {
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly value = input<string>();
  readonly table = input<ChartTableData | null>(null);
  readonly defaultView = input<'chart' | 'table'>('chart');
  /** Bump to put the card back on its default view (used by Reset prototype). */
  readonly resetKey = input<number>(0);
  readonly viewChange = output<'chart' | 'table'>();
  protected readonly view = signal<'chart' | 'table'>('chart');

  constructor() {
    effect(() => {
      this.resetKey();
      this.view.set(this.defaultView());
    });
  }

  protected setView(v: 'chart' | 'table') {
    this.view.set(v);
    this.viewChange.emit(v);
  }
}
