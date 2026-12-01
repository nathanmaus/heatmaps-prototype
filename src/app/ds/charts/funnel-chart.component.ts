import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { CHART_SEQ, ChartTip, NumberFormat, formatNumber, observeWidth } from './chart-kit';
import { DsChartTooltip } from './chart-parts.component';

export interface FunnelStage {
  label: string;
  value: number;
  color?: string;
}

const ROW = 48; // 20px label line + 4px gap + 24px bar
const GAP = 12;

/** Angular port of the design system's FunnelChart: ranked stages, one hue, most contrast at the top stage. */
@Component({
  selector: 'ds-funnel-chart',
  imports: [DsChartTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="funnel" role="list" [attr.aria-label]="label()" (pointerleave)="active.set(null)">
      @for (s of stages(); track s.label; let i = $index) {
        <div
          class="stage"
          role="listitem"
          tabindex="0"
          (focus)="active.set(i)"
          (blur)="active.set(null)"
          (pointerenter)="active.set(i)"
        >
          <div class="line">
            <span class="name">{{ s.label }}</span>
            <span class="num">{{ valueFormat()(s.value) }}</span>
            @if (showConversion()) {
              <span class="conv">{{
                i ? pct(+s.value || 0, +stages()[i - 1].value || 0) : ''
              }}</span>
            }
          </div>
          <div class="track">
            <div
              class="bar"
              [style.width.%]="barWidth(s)"
              [style.background]="s.color || seq(i)"
              [style.opacity]="active() === null || active() === i ? 1 : 0.4"
            ></div>
          </div>
        </div>
      }
      <ds-chart-tooltip [tip]="tip()" [containerWidth]="width()" />
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .funnel {
      position: relative;
      display: grid;
      gap: var(--space-3);
      min-width: 0;
    }
    .stage {
      display: grid;
      gap: var(--space-1);
      outline: none;
      min-height: var(--space-9);
    }
    .line {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
      font: var(--type-body-sm);
    }
    .name {
      color: var(--text-body);
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .num {
      color: var(--text-strong);
      font-weight: var(--weight-semibold);
      font-variant-numeric: tabular-nums;
    }
    .conv {
      width: var(--space-9);
      text-align: right;
      font: var(--type-body-xs);
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
    }
    .track {
      height: var(--space-6);
      background: var(--surface-sunken);
      border-radius: var(--radius-xs);
    }
    .bar {
      height: 100%;
      border-radius: 0 var(--radius-xs) var(--radius-xs) 0;
      transition: opacity var(--duration-fast) var(--ease-standard);
    }
  `,
})
export class DsFunnelChart {
  readonly stages = input<FunnelStage[]>([]);
  readonly valueFormat = input<NumberFormat>(formatNumber);
  readonly showConversion = input(true);
  readonly ariaLabel = input<string>();

  protected readonly width = observeWidth(inject(ElementRef));
  protected readonly active = signal<number | null>(null);
  private readonly max = computed(() => Math.max(1, ...this.stages().map((s) => +s.value || 0)));
  protected readonly label = computed(
    () =>
      this.ariaLabel() ||
      'Funnel: ' +
        this.stages()
          .map((s) => s.label + ' ' + this.valueFormat()(s.value))
          .join(', '),
  );

  protected pct(a: number, b: number) {
    return b ? Math.round((a / b) * 100) + '%' : 'None';
  }
  protected seq(i: number) {
    return CHART_SEQ[Math.min(i, CHART_SEQ.length - 1)];
  }
  protected barWidth(s: FunnelStage) {
    return Math.max(2, ((+s.value || 0) / this.max()) * 100);
  }

  protected readonly tip = computed<ChartTip | null>(() => {
    const a = this.active();
    const st = this.stages();
    if (a === null || !st[a]) return null;
    const first = +st[0].value || 1;
    const w = this.width();
    return {
      x: Math.min(w - 96, Math.max(96, (((+st[a].value || 0) / this.max()) * w) / 2)),
      y: a * (ROW + GAP) - 4,
      title: st[a].label,
      rows: [
        { label: 'Count', value: this.valueFormat()(st[a].value) },
        ...(a
          ? [
              {
                label: 'Of previous stage',
                value: this.pct(+st[a].value || 0, +st[a - 1].value || 0),
              },
            ]
          : []),
        ...(a ? [{ label: 'Of ' + st[0].label, value: this.pct(+st[a].value || 0, first) }] : []),
      ],
    };
  });
}
