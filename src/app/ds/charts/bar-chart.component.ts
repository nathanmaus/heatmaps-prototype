import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  ChartSeries,
  ChartTip,
  NumberFormat,
  cartesianLayout,
  formatCompact,
  formatNumber,
  observeWidth,
  seriesColor,
} from './chart-kit';
import { DsChartLegend, DsChartTooltip } from './chart-parts.component';

/** A bar with a 4px rounded data end and a square baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Angular port of the design system's BarChart: grouped bars, one y axis from zero, arrow keys move the highlight. */
@Component({
  selector: 'ds-bar-chart',
  imports: [DsChartLegend, DsChartTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showLegend()) {
      <ds-chart-legend [items]="legendItems()" />
    }
    <div class="plot" [style.height.px]="height()">
      @if (width() > 0) {
        @let L = layout();
        <svg
          [attr.width]="width()"
          [attr.height]="height()"
          role="img"
          tabindex="0"
          [attr.aria-label]="label()"
          (pointermove)="onMove($event)"
          (pointerleave)="active.set(null)"
          (keydown)="onKey($event)"
          (blur)="active.set(null)"
        >
          <g aria-hidden="true">
            @for (t of L.ticks; track t; let i = $index) {
              <line
                [attr.x1]="L.m.left"
                [attr.x2]="width() - L.m.right"
                [attr.y1]="round(L.y(t)) + 0.5"
                [attr.y2]="round(L.y(t)) + 0.5"
                [attr.stroke]="i === 0 ? 'var(--border-default)' : 'var(--border-subtle)'"
                stroke-width="1"
              />
              <text class="axis" [attr.x]="L.m.left - 8" [attr.y]="L.y(t)" dy="4" text-anchor="end">
                {{ L.tickLabels[i] }}
              </text>
            }
          </g>
          @if (active() !== null) {
            <rect
              [attr.x]="L.m.left + band() * active()!"
              [attr.y]="L.m.top"
              [attr.width]="band()"
              [attr.height]="L.plotH"
              fill="var(--surface-hover)"
              opacity="0.6"
            />
          }
          @for (b of bars(); track $index) {
            <path [attr.d]="b.d" [attr.fill]="b.fill" />
          }
          <g aria-hidden="true">
            @for (x of xLabels(); track $index) {
              <text
                class="axis"
                [attr.x]="x.x"
                [attr.y]="L.m.top + L.plotH + 20"
                text-anchor="middle"
              >
                {{ x.label }}
              </text>
            }
          </g>
        </svg>
      }
      <ds-chart-tooltip [tip]="tip()" [containerWidth]="width()" />
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      min-width: 0;
    }
    .plot {
      position: relative;
      width: 100%;
    }
    svg {
      display: block;
      outline: none;
      touch-action: pan-y;
    }
    .axis {
      font: var(--type-body-xs);
      fill: var(--text-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class DsBarChart {
  readonly data = input<Record<string, any>[]>([]);
  readonly series = input<ChartSeries[]>([]);
  readonly height = input(240);
  readonly valueFormat = input<NumberFormat>(formatNumber);
  readonly tickFormat = input<NumberFormat>(formatCompact);
  readonly legend = input<boolean | null>(null);
  readonly ariaLabel = input<string>();

  protected readonly width = observeWidth(inject(ElementRef));
  protected readonly active = signal<number | null>(null);
  protected readonly round = Math.round;

  protected readonly layout = computed(() =>
    cartesianLayout(this.width(), this.height(), this.data(), this.series(), this.tickFormat()),
  );
  protected readonly band = computed(() => this.layout().plotW / Math.max(1, this.data().length));
  private readonly xAt = (i: number) => this.layout().m.left + this.band() * i + this.band() / 2;
  protected readonly showLegend = computed(() => this.legend() ?? this.series().length > 1);
  protected readonly legendItems = computed(() =>
    this.series().map((s, i) => ({ label: s.label, color: seriesColor(s, i) })),
  );
  protected readonly label = computed(
    () =>
      this.ariaLabel() ||
      'Bar chart: ' +
        this.series()
          .map((s) => s.label)
          .join(', ') +
        ' by ' +
        this.data()
          .map((d) => d['label'])
          .join(', '),
  );

  protected readonly bars = computed(() => {
    const L = this.layout();
    const ns = Math.max(1, this.series().length);
    const gap = 2;
    const barW = Math.max(4, Math.min(24, (this.band() * 0.64 - gap * (ns - 1)) / ns));
    const groupW = barW * ns + gap * (ns - 1);
    const out: { d: string; fill: string }[] = [];
    this.data().forEach((d, i) =>
      this.series().forEach((s, si) => {
        const x = this.xAt(i) - groupW / 2 + si * (barW + gap);
        const y = L.y(d[s.key]);
        out.push({ d: barPath(x, y, barW, L.m.top + L.plotH - y), fill: seriesColor(s, si) });
      }),
    );
    return out;
  });

  /** Category labels under the plot, thinned so they never collide. */
  protected readonly xLabels = computed(() => {
    const labels = this.data().map((d) => String(d['label']));
    const longest = Math.max(1, ...labels.map((l) => l.length)) * 7 + 8;
    const every = Math.max(1, Math.ceil(longest / Math.max(1, this.band())));
    return labels
      .map((label, i) => ({ label, x: this.xAt(i), show: i % every === 0 }))
      .filter((l) => l.show);
  });

  protected readonly tip = computed<ChartTip | null>(() => {
    const a = this.active();
    const d = a !== null ? this.data()[a] : null;
    if (a === null || !d) return null;
    const L = this.layout();
    return {
      x: this.xAt(a),
      y: L.y(Math.max(...this.series().map((s) => +d[s.key] || 0))) - 8,
      title: d['label'],
      rows: this.series().map((s, si) => ({
        label: s.label,
        color: seriesColor(s, si),
        value: this.valueFormat()(d[s.key]),
      })),
    };
  });

  protected onMove(e: PointerEvent) {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - this.layout().m.left) / this.band());
    this.active.set(i >= 0 && i < this.data().length ? i : null);
  }

  protected onKey(e: KeyboardEvent) {
    const n = this.data().length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      this.active.update((a) =>
        a === null ? (d > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, a + d)),
      );
    } else if (e.key === 'Escape') this.active.set(null);
  }
}
