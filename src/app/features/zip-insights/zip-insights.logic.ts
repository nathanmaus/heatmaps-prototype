// @ts-nocheck
/*
 * View logic for the zip code insights page, ported from the Claude Design prototype (ZipInsights.dc.html).
 * The logic is unchanged: it turns props + state into the values the template shows (renderVals). Its data is
 * mock (see README, "Data"), and it is loosely typed on purpose: replace it with typed services as each piece is
 * wired to SubHub's APIs, rather than tightening the mock.
 */
import { DcLogic } from '../../shared/dc-logic';
// Example detail (92867 · Orange, This month, Net profit) for the page on its own; the dashboard passes a real one.
import DEFAULT_DETAIL from './data/example-92867.json';

const VIEW_TABS = [
  { value: 'net', label: 'Net profit' },
  { value: 'revenue', label: 'Gross revenue' },
  { value: 'install', label: 'Proposal to install' },
  { value: 'mkt', label: 'Marketing' },
];
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const compactMoney = (v) =>
  v >= 1e6
    ? '$' + +(v / 1e6).toFixed(1) + 'M'
    : v >= 1e3
      ? '$' + +(v / 1e3).toFixed(1) + 'K'
      : '$' + Math.round(v);
const days = (v) => v + (v === 1 ? ' day' : ' days');
// Each tab uses the same colour as its heatmap view: Net profit blue, Gross revenue violet, Proposal to install green.
// main = this zip's bars and its Location highlight; ramp = the funnel's stages, darkest first. The average zip code is always grey (chart-other).
const shades = (c) => [
  'color-mix(in srgb, ' + c + ' 35%, var(--surface-card))',
  'color-mix(in srgb, ' + c + ' 65%, var(--surface-card))',
  c,
  'color-mix(in srgb, ' + c + ' 65%, var(--text-strong))',
];
// Same tokens and shades as the heatmap. They flip with the theme on their own, so there is one set for both themes.
const VIEW_COLOR = {
  net: {
    main: 'var(--chart-seq-2)',
    ramp: ['var(--chart-seq-1)', 'var(--chart-seq-2)', 'var(--chart-seq-3)', 'var(--chart-seq-4)'],
  },
  revenue: { main: 'var(--chart-3)', ramp: shades('var(--chart-3)').reverse() },
  install: {
    main: 'var(--status-success-dot)',
    ramp: shades('var(--status-success-dot)').reverse(),
  },
  mkt: { main: 'var(--chart-teal)', ramp: shades('var(--chart-teal)').reverse() },
};
const FORMATS = {
  money: { value: money, tick: compactMoney },
  pct: { value: (v) => v + '%', tick: (v) => v + '%' },
  days: { value: days, tick: (v) => String(v) },
  x: {
    value: (v) => (v >= 10 ? Math.round(v) : +(+v).toFixed(1)) + '×',
    tick: (v) => (v >= 10 ? Math.round(v) : +(+v).toFixed(1)) + '×',
  },
};
export class ZipInsightsLogic extends DcLogic {
  // The tab opened from the heatmap; switching here changes only this page.
  state = { view: null };
  componentDidUpdate(prev) {
    if (prev.detail !== this.props.detail) this.setState({ view: null });
  }
  renderVals() {
    const d = this.props.detail || DEFAULT_DETAIL;
    const view = d.views[this.state.view] ? this.state.view : d.views[d.view] ? d.view : 'net';
    const V = d.views[view];
    const C = VIEW_COLOR[view];
    const charts = V.charts.map((c) => {
      const fmt = FORMATS[c.fmt] || FORMATS.money;
      return Object.assign({}, c, {
        data:
          c.kind === 'funnel'
            ? c.data.map((st, i) => Object.assign({}, st, { color: C.ramp[Math.min(i, 3)] }))
            : c.data,
        series: c.series
          ? c.series.map((se) =>
              Object.assign({}, se, { color: se.key === 'avg' ? 'var(--chart-other)' : C.main }),
            )
          : c.series,
        isFunnel: c.has && c.kind === 'funnel',
        isBar: c.has && c.kind === 'bar',
        isEmpty: !c.has,
        valueFormat: fmt.value,
        tickFormat: fmt.tick,
        aria:
          c.title +
          ' for ' +
          d.zip +
          (c.kind === 'bar' ? ', compared with the average zip code' : ''),
      });
    });
    return {
      d,
      view,
      viewTabs: VIEW_TABS,
      onView: (v) => this.setState({ view: v && v.target ? v.target.value : v }),
      status: V.status,
      groups: V.groups,
      stats: V.stats,
      charts,
      zipFill: C.main,
      themeAttr: (this.props.theme ?? 'Light') === 'Dark' ? 'dark' : 'light',
      back: () => {
        if (this.props.onBack) this.props.onBack();
      },
      subline: [d.county, d.jobLabel, d.rangeLabel, d.dates].filter(Boolean).join(' · '),
      mapLabel: 'Map showing where ' + d.zip + ' is, with neighbouring zip codes',
      iconSize: 16,
      chartH: 200,
    };
  }
}
