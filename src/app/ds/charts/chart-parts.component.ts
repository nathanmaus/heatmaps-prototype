import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ChartTip } from './chart-kit';

/** The chart hover card, kept inside the chart's edges. */
@Component({
  selector: 'ds-chart-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tip(); as t) {
      <div class="tip" role="presentation" [style.left.px]="left()" [style.top.px]="max0(t.y)">
        @if (t.title != null) {
          <span class="title">{{ t.title }}</span>
        }
        @for (r of t.rows; track $index) {
          <span class="row">
            @if (r.color) {
              <span class="sw" aria-hidden="true" [style.background]="r.color"></span>
            }
            <span class="lbl">{{ r.label }}</span>
            <span class="val">{{ r.value }}</span>
          </span>
        }
      </div>
    }
  `,
  styles: `
    .tip {
      position: absolute;
      width: 192px;
      transform: translateY(-100%);
      pointer-events: none;
      z-index: 2;
      box-sizing: border-box;
      background: var(--surface-card);
      border: var(--border-width) solid var(--border-subtle);
      border-radius: var(--radius-sm);
      box-shadow: var(--shadow-md);
      padding: var(--space-2) var(--space-3);
      display: grid;
      gap: var(--space-1);
    }
    .title {
      font: var(--type-body-xs);
      font-weight: var(--weight-semibold);
      color: var(--text-strong);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font: var(--type-body-xs);
      color: var(--text-body);
    }
    .sw {
      width: 12px;
      height: 12px;
      border-radius: var(--radius-xs);
      flex: none;
    }
    .lbl {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .val {
      font-weight: var(--weight-semibold);
      color: var(--text-strong);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class DsChartTooltip {
  readonly tip = input<ChartTip | null>(null);
  readonly containerWidth = input(192);
  protected readonly left = computed(() => {
    const t = this.tip();
    if (!t) return 0;
    return Math.max(0, Math.min(t.x - 96, (this.containerWidth() || 192) - 192));
  });
  protected max0(v: number) {
    return Math.max(0, v);
  }
}

export interface LegendItem {
  label: string;
  color: string;
}

@Component({
  selector: 'ds-chart-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (it of items(); track it.label) {
        <li><span aria-hidden="true" [style.background]="it.color"></span>{{ it.label }}</li>
      }
    </ul>
  `,
  styles: `
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-4);
    }
    li {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      font: var(--type-body-xs);
      font-weight: var(--weight-medium);
      color: var(--text-body);
    }
    li span {
      width: 12px;
      height: 12px;
      border-radius: var(--radius-xs);
    }
  `,
})
export class DsChartLegend {
  readonly items = input<LegendItem[]>([]);
}

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}
export interface ChartTableData {
  columns: TableColumn[];
  rows: Record<string, any>[];
}

/** The table view: the same numbers as rows, for screen readers, print, and anyone who wants exact values. */
@Component({
  selector: 'ds-chart-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <table>
        @if (caption()) {
          <caption>
            {{
              caption()
            }}
          </caption>
        }
        <thead>
          <tr>
            @for (c of data().columns; track c.key; let i = $index) {
              <th scope="col" [style.text-align]="c.align || (i === 0 ? 'left' : 'right')">
                {{ c.label }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (r of data().rows; track $index) {
            <tr>
              @for (c of data().columns; track c.key; let i = $index) {
                <td
                  [style.text-align]="c.align || (i === 0 ? 'left' : 'right')"
                  [class.first]="i === 0"
                >
                  {{ r[c.key] }}
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .wrap {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    caption {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
    th {
      padding: var(--space-2) var(--space-3);
      font: var(--type-body-xs);
      font-weight: var(--weight-semibold);
      letter-spacing: var(--tracking-eyebrow);
      text-transform: uppercase;
      color: var(--text-muted);
      border-bottom: var(--border-width) solid var(--border-subtle);
      white-space: nowrap;
    }
    td {
      padding: var(--space-2) var(--space-3);
      font: var(--type-body-sm);
      font-variant-numeric: tabular-nums;
      color: var(--text-strong);
      border-bottom: var(--border-width) solid var(--border-subtle);
    }
    td.first {
      color: var(--text-body);
    }
    tr:last-child td {
      border-bottom: none;
    }
  `,
})
export class DsChartTable {
  readonly data = input.required<ChartTableData>();
  readonly caption = input<string>();
}
