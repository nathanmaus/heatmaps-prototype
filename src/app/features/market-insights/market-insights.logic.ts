// @ts-nocheck
/*
 * View logic for the county market page, ported from the Claude Design prototype (MarketInsights.dc.html).
 * The logic is unchanged: it turns props + state into the values the template shows (renderVals). Its data is
 * mock (see README, "Data"), and it is loosely typed on purpose: replace it with typed services as each piece is
 * wired to SubHub's APIs, rather than tightening the mock.
 */
import { DcLogic } from '../../shared/dc-logic';
// Example detail (San Bernardino County) for the page on its own; the dashboard passes a real one.
import DEFAULT_DETAIL from './data/example-san-bernardino.json';

export class MarketInsightsLogic extends DcLogic {
  state = { showAll: false, requested: {} };
  componentDidUpdate(prev) {
    if (prev.detail !== this.props.detail) this.setState({ showAll: false });
  }
  renderVals() {
    const d = this.props.detail || DEFAULT_DETAIL;
    const all = d.ahj;
    const n = (f) => all.filter(f).length;
    return {
      d,
      themeAttr: (this.props.theme ?? 'Light') === 'Dark' ? 'dark' : 'light',
      back: () => {
        if (this.props.onBack) this.props.onBack();
      },
      mapLabel: 'Map with ' + d.name + ' highlighted among its neighbouring counties',
      hasLocNote: !!d.locNote,
      iconSize: 16,
      headIcon: 20,
      chartH: 200,
      jobFmt: (v) =>
        v >= 1e6
          ? +(v / 1e6).toFixed(1) + 'M'
          : v >= 1e3
            ? +(v / 1e3).toFixed(1) + 'K'
            : String(Math.round(v)),
      jobsAria:
        'Estimated jobs per year by job type for ' + d.name + ', compared with the average county',
      ahjCounts: [
        {
          value: String(n((a) => a.badge.label === 'Instant permit')),
          label: 'Instant permit (SolarAPP+)',
        },
        { value: String(n((a) => a.badge.label === 'Rules on file')), label: 'Rules on file' },
        { value: String(n((a) => a.badge.label === 'Not researched')), label: 'Not researched' },
      ],
      ahjShown: this.state.showAll ? all : all.slice(0, 6),
      canExpand: all.length > 6,
      expandLabel: this.state.showAll ? 'Show fewer' : 'Show all ' + all.length,
      expandIcon: this.state.showAll ? 'chevron-up' : 'chevron-down',
      toggleAll: () => this.setState((s) => ({ showAll: !s.showAll })),
      hasIncentives: d.incentives.length > 0,
      noIncentives: d.incentives.length === 0,
      // Request research (prototype): marks this county's unknown utilities as requested. In production it would open a
      // research task on the database's Open gaps / next action list.
      requested: !!this.state.requested[d.name],
      requestResearch: () =>
        this.setState((s) => ({ requested: Object.assign({}, s.requested, { [d.name]: true }) })),
    };
  }
}
