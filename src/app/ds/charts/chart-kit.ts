/* Shared chart plumbing, ported from the design system's ChartKit.jsx: tick maths, number formats and layout.
   Every size is on the 4px grid; every colour is a token. */
import { DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';

export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'];
export const CHART_OTHER = 'var(--chart-other)';
export const CHART_SEQ = [
  'var(--chart-seq-1)',
  'var(--chart-seq-2)',
  'var(--chart-seq-3)',
  'var(--chart-seq-4)',
];

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
}
export type NumberFormat = (v: number) => string;

export function seriesColor(s: ChartSeries | undefined, i: number): string {
  if (s?.color) return s.color;
  return i < CHART_COLORS.length ? CHART_COLORS[i] : CHART_OTHER;
}

export const formatNumber: NumberFormat = (v) =>
  v == null || isNaN(v) ? 'None' : Number(v).toLocaleString();

export function formatCompact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return +(v / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return +(v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return +(v / 1e3).toFixed(1) + 'K';
  return String(+v.toFixed(2));
}

/** Rounded axis: max snaps up to 1, 2, 2.5 or 5 × 10^n so gridlines land on readable numbers. */
export function niceScale(maxValue: number, count = 4): { max: number; ticks: number[] } {
  const max = Math.max(0, maxValue || 0);
  if (max === 0) return { max: 1, ticks: [0, 1] };
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(+t.toFixed(10));
  return { max: top, ticks };
}

export const snap4 = (n: number) => Math.ceil(n / 4) * 4;

export interface CartesianLayout {
  m: { top: number; right: number; bottom: number; left: number };
  plotW: number;
  plotH: number;
  y: (v: number) => number;
  ticks: number[];
  tickLabels: string[];
  max: number;
}

/** Shared frame for cartesian charts: one y axis from zero, recessive 1px grid. */
export function cartesianLayout(
  width: number,
  height: number,
  data: Record<string, any>[],
  series: ChartSeries[],
  tickFormat: NumberFormat = formatCompact,
): CartesianLayout {
  let maxV = 0;
  data.forEach((d) =>
    series.forEach((s) => {
      maxV = Math.max(maxV, +d[s.key] || 0);
    }),
  );
  const { max, ticks } = niceScale(maxV, 4);
  const tickLabels = ticks.map((t) => String(tickFormat(t)));
  const left = snap4(Math.ceil(Math.max(...tickLabels.map((t) => t.length)) * 7.5) + 12);
  const m = { top: 8, right: 8, bottom: 28, left };
  const plotW = Math.max(0, width - m.left - m.right);
  const plotH = Math.max(0, height - m.top - m.bottom);
  const y = (v: number) => m.top + plotH - (Math.max(0, +v || 0) / max) * plotH;
  return { m, plotW, plotH, y, ticks, tickLabels, max };
}

/** Width of the host element, kept current with a ResizeObserver (the React useChartWidth hook). */
export function observeWidth(el: ElementRef<HTMLElement>) {
  const width = signal(0);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const node = el.nativeElement;
    const measure = () => width.set(Math.round(node.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    destroyRef.onDestroy(() => ro.disconnect());
  });
  return width;
}

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}
export interface ChartTip {
  x: number;
  y: number;
  title?: string;
  rows: TooltipRow[];
}
