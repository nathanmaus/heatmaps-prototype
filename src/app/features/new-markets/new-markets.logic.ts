// @ts-nocheck
/*
 * View logic for the New markets card, ported from the Claude Design prototype (NewMarkets.dc.html (built from geo/nm_zoom.js)).
 * The logic is unchanged: it turns props + state into the values the template shows (renderVals). Its data is
 * mock (see README, "Data"), and it is loosely typed on purpose: replace it with typed services as each piece is
 * wired to SubHub's APIs, rather than tightening the mock.
 */
import { DcLogic } from '../../shared/dc-logic';
import US_SHAPES from './data/us_shapes.json';
import STATES_JSON from './data/states.json';
import AREAS_US from './data/areas_us.json';
import DG_CA_JSON from './data/dg_ca.json';
// New markets: a zoomable map. United States (states) → a state (its counties) → a county's market page.
// Shapes: Census outlines via us-atlas, all in one US Albers projection (975 × 610), so zooming is a viewBox change.
// Data: the Utility Interconnection & MPU Database (state rules, utilities, permit offices, incentives, county crosswalk).
const SHAPES = US_SHAPES;
const STATES = STATES_JSON;
const COUNTY_DATA = AREAS_US;
// Real home solar and battery installs for California counties: CPUC California DG Stats, Interconnected Project Sites (data through Sep 30, 2026),
// residential projects only, counted by approval year. Per county: [solar 2024, solar 2025, solar 2026 to Sep, battery 2025, all solar ever].
// Covers PG&E, SCE and SDG&E customers only; city and district utilities (LADWP, SMUD, IID, Anaheim…) aren't in it.
const DG_CA = DG_CA_JSON;
const DG_CA_TOTAL = [146083, 119850]; // 2025 home solar and home battery installs, all PG&E / SCE / SDG&E territory
const AS_OF = 'Nov 20, 2026';
const W = 975,
  H = 610;
const HOME_ST = 'CA';
// Southern California: where "Near you" frames the map (the company sells in Orange and Riverside counties).
const SOCAL = ['06083', '06111', '06037', '06029', '06071', '06065', '06059', '06073', '06025'];
const SEQ = [
  'var(--chart-seq-4)',
  'var(--chart-seq-3)',
  'var(--chart-seq-2)',
  'var(--chart-seq-1)',
];
const HOME_FILL = 'var(--border-default)';
const BANDS = [{ label: '75–100' }, { label: '60–74' }, { label: '40–59' }, { label: 'Under 40' }];
const VIEW = {
  fit: {
    tab: 'Best fit',
    label: 'Market fit',
    states: 'Best fit states',
    counties: 'Best fit counties',
  },
  demand: { tab: 'Demand', label: 'Demand', states: 'Most demand', counties: 'Most demand' },
  ease: {
    tab: 'Ease of entry',
    label: 'Ease of entry',
    states: 'Easiest to enter',
    counties: 'Easiest to enter',
  },
};
const COVERAGE = {
  deep: { label: 'Deep data coverage', tone: 'brand', short: 'Deep data' },
  partial: {
    label: 'Partial data coverage',
    tone: 'warning',
    short: 'County data, partly researched',
  },
  utilities: { label: 'Utilities only', tone: 'neutral', short: 'Utilities only' },
};
const ADOPT_FALLBACK = 0.05; // when no utility reports rooftop solar to EIA
const HOMES_PER_PERSON = 0.2; // owner-occupied single-family homes, roughly; production: Census ACS
// ---- Jobs per year (estimates, not in the database) ----
// The page's Job type dropdown picks which market the Demand score uses. Rules of thumb, per home per year:
// solar = 8% of the area's rooftop solar adoption (min 0.2%); battery = solar × attach rate (45% in California, 15% elsewhere);
// roofing = 4% (a roof lasts ~25 years), ×1.3 in hail states; HVAC = 6.5% (a system lasts ~15 years), ×1.2 in hot states.
const JOB_KEYS = ['solar', 'roofing', 'battery', 'hvac'];
const JOB_LABEL = {
  all: 'All job types',
  solar: 'Solar',
  roofing: 'Roofing',
  battery: 'Battery',
  hvac: 'HVAC',
};
const HAIL = { TX: 1.3, OK: 1.3, KS: 1.3, NE: 1.3, CO: 1.2, SD: 1.2 };
const HOT = { TX: 1.2, FL: 1.2, AZ: 1.2, NV: 1.2, LA: 1.2 };
function marketJobs(homes, adopt, st) {
  const solar = homes * Math.max(0.002, adopt * 0.08);
  const j = {
    solar,
    battery: solar * (st === 'CA' ? 0.45 : 0.15),
    roofing: homes * 0.04 * (HAIL[st] || 1),
    hvac: homes * 0.065 * (HOT[st] || 1),
  };
  JOB_KEYS.forEach((k) => {
    j[k] = Math.round(j[k]);
  });
  j.all = JOB_KEYS.reduce((a, k) => a + j[k], 0);
  return j;
}
// Your own jobs this year in the counties you sell in (from the heatmap's data, same job types).
const YOUR_JOBS = {
  '06059': { all: 1369, solar: 985, roofing: 34, battery: 350, hvac: 0 },
  '06065': { all: 188, solar: 134, roofing: 3, battery: 50, hvac: 1 },
};
let JOB = 'all';
const jobWord = () =>
  JOB === 'all' ? '' : (JOB === 'hvac' ? 'HVAC' : JOB_LABEL[JOB].toLowerCase()) + ' ';
// Demand from jobs: log scale between the smallest and largest market in the comparison set.
function logScale(rows) {
  const ls = rows.map((r) => Math.log10(Math.max(1, r.jobs[JOB])));
  const lo = Math.min(...ls),
    hi = Math.max(...ls);
  return (r) => (hi > lo ? clamp01((Math.log10(Math.max(1, r.jobs[JOB])) - lo) / (hi - lo)) : 0.5);
}
const shortName = (n) => n.replace(/ County$/, '');
const pct = (x) => Math.round(x * 100) + '%';
const compactN = (v) =>
  v >= 1e6
    ? +(v / 1e6).toFixed(1) + 'M'
    : v >= 1e3
      ? Math.round(v / 1e3) + 'K'
      : String(Math.round(v));
const plural = (n, one, many) =>
  n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many || one + 's');
const binOf = (s) => (s >= 75 ? 3 : s >= 60 ? 2 : s >= 40 ? 1 : 0);
const listJoin = (a, max) =>
  a.slice(0, max).join(', ') + (a.length > max ? ' and ' + (a.length - max) + ' more' : '');
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const FIPS_ST = {};
SHAPES.states.forEach((s) => {
  const st = Object.values(STATES).find((x) => x.name === s.name);
  if (st) FIPS_ST[s.fips] = st.st;
});
const ST_SHAPE = {};
SHAPES.states.forEach((s) => {
  if (FIPS_ST[s.fips]) ST_SHAPE[FIPS_ST[s.fips]] = s;
});
const C_SHAPE = {};
SHAPES.counties.forEach((c) => {
  C_SHAPE[c.fips] = c;
});

// ---- State scores (all 50 states + DC) ----
// Demand: homes without solar = population × 0.2 × (1 − rooftop solar adoption from EIA-861, in the database).
// Ease of entry: utilities researched (share of homes they serve) 35%, permit offices researched 35%,
// permit offices on SolarAPP+ 15%, state interconnection rule verified 15%.
const STATE_CACHE = {};
function stateRows() {
  if (STATE_CACHE[JOB]) return STATE_CACHE[JOB];
  const rows = Object.values(STATES).map((s) => {
    const adopt = s.adopt != null ? s.adopt : ADOPT_FALLBACK;
    const homes = Math.round(s.pop * HOMES_PER_PERSON);
    const noSolar = Math.round(homes * (1 - adopt));
    const known = s.nA ? s.known / s.nA : 0,
      sapp = s.nA ? s.sapp / s.nA : 0;
    const ease = 100 * (0.35 * s.uResShare + 0.35 * known + 0.15 * sapp + 0.15 * s.ruleScore);
    const jobs = marketJobs(homes, adopt, s.st);
    // California: the real 2025 totals from CPUC DG Stats (PG&E, SCE and SDG&E customers; city utilities not included).
    if (s.st === 'CA') {
      jobs.solar = DG_CA_TOTAL[0];
      jobs.battery = DG_CA_TOTAL[1];
      jobs.all = JOB_KEYS.reduce((a, k) => a + jobs[k], 0);
    }
    return {
      s,
      home: s.st === HOME_ST,
      homes,
      noSolar,
      adopt,
      adoptKnown: s.adopt != null,
      jobs,
      ease: Math.round(ease),
      knownShare: known,
    };
  });
  const sc = logScale(rows);
  rows.forEach((r) => {
    r.demand = Math.round(100 * sc(r));
    r.fit = Math.round((r.demand + r.ease) / 2);
  });
  const by = {};
  rows.forEach((r) => {
    by[r.s.st] = r;
  });
  STATE_CACHE[JOB] = { rows, by };
  return STATE_CACHE[JOB];
}

// ---- County scores (states with county data in the database) ----
// Demand in your home state: homes without solar 45%, leads you couldn't serve 35% (mock), drive from Orange County 20% (straight-line estimate).
// Demand in a new state: homes without solar only; there are no leads or crews there yet.
// Ease of entry: permit offices on SolarAPP+ 35%, permit rules on file 20%, utilities researched 20%, fewer utilities 10%,
// an incentive open (half for a waitlist) 5%, local engineering / panel upgrade / inspection rules on file 10%.
function driveMin(fips) {
  // Straight-line km from central Orange County to the county's nearest edge, ×1.3 for roads at about 70 km/h, plus 15 min to get going.
  const km = SHAPES.km[fips];
  return km == null ? 0 : Math.round(15 + ((km * 1.3) / 70) * 60);
}
const COUNTY_ROWS = {},
  COUNTY_AVG = {};
function countyRows(st) {
  const key = st + '|' + JOB;
  if (COUNTY_ROWS[key]) return COUNTY_ROWS[key];
  const A = COUNTY_DATA[st];
  if (!A) return null;
  const near = st === HOME_ST;
  const rows = Object.entries(A.counties).map(([fips, c]) => {
    const us = c.u.map((id) => A.utilities[id]);
    const mu = us.find((u) => u.adopt != null);
    const homes = Math.round(c.pop * HOMES_PER_PERSON);
    // California: real DG Stats counts where PG&E / SCE / SDG&E serve most homes (all solar ever is at least 3% of homes);
    // counties mostly served by a city or district utility (Sacramento, Imperial…) keep the estimate.
    const dgRow = st === 'CA' ? DG_CA[fips] : null;
    const dg =
      dgRow && dgRow[4] / homes >= 0.03
        ? { pv24: dgRow[0], pv25: dgRow[1], pv26: dgRow[2], bat25: dgRow[3], pvAll: dgRow[4] }
        : null;
    const adopt = dg ? Math.min(0.6, dg.pvAll / homes) : mu ? mu.adopt : ADOPT_FALLBACK;
    const noSolar = Math.round(homes * (1 - adopt));
    const jobs = marketJobs(homes, adopt, st);
    if (dg) {
      jobs.solar = dg.pv25;
      jobs.battery = dg.bat25;
      jobs.all = JOB_KEYS.reduce((a, k) => a + jobs[k], 0);
    }
    const drive = near ? driveMin(fips) : null;
    const nA = c.ahj.length || 1,
      sapp = c.ahj.filter((x) => x[1]).length,
      known = c.ahj.filter((x) => x[2]).length;
    const nU = us.length || 1,
      ures = us.filter((u) => u.status === 'researched').length;
    const ucount = Math.max(0, 1 - (us.length - 1) * 0.12);
    const inc = c.incentives.some((i) => i.status === 'Open')
      ? 1
      : c.incentives.some((i) => i.status === 'Waitlist')
        ? 0.5
        : 0;
    const rules = c.rules.filter((r) => r.known).length / c.rules.length;
    const ease =
      100 *
      (0.35 * (sapp / nA) +
        0.2 * (known / nA) +
        0.2 * (ures / nU) +
        0.1 * ucount +
        0.05 * inc +
        0.1 * rules);
    return {
      fips,
      c,
      us,
      near,
      drive,
      homes,
      noSolar,
      adopt,
      adoptKnown: !!mu || !!dg,
      adoptSource: dg ? 'DG Stats' : 'EIA',
      dg,
      sapp,
      known,
      ahjTotal: c.ahj.length,
      sappShare: sapp / nA,
      knownShare: known / nA,
      ures,
      uTotal: us.length,
      jobs,
      mine: YOUR_JOBS[fips] || null,
      ease: Math.round(ease),
    };
  });
  // Demand: the market for the selected job type (log scale across the state's counties); near you it also weighs leads 35% and drive 20%.
  const sc = logScale(rows);
  rows.forEach((r) => {
    const h = sc(r);
    r.demand = Math.round(
      near
        ? 100 *
            (0.45 * h + 0.35 * Math.min(1, r.c.leads / 40) + 0.2 * (1 - Math.min(1, r.drive / 360)))
        : 100 * h,
    );
    r.fit = Math.round((r.demand + r.ease) / 2);
  });
  COUNTY_ROWS[key] = rows;
  const cs = rows.filter((r) => !r.c.home);
  const m = (f) => cs.reduce((s, r) => s + f(r), 0) / cs.length;
  COUNTY_AVG[key] = {
    fit: m((r) => r.fit),
    noSolar: m((r) => r.noSolar),
    jobs: Object.fromEntries(['all'].concat(JOB_KEYS).map((k) => [k, m((r) => r.jobs[k])])),
    leads: m((r) => r.c.leads),
    drive: near ? m((r) => r.drive) : 0,
    sappShare: m((r) => r.sappShare),
    knownShare: m((r) => r.knownShare),
    uTotal: m((r) => r.uTotal),
  };
  return rows;
}
function statusOf(fit) {
  return fit >= 75
    ? { label: 'Strong fit', tone: 'brand' }
    : fit >= 55
      ? { label: 'Worth a look', tone: 'neutral' }
      : { label: 'Harder to enter', tone: 'warning' };
}
function rankIn(rows, r, key) {
  return (
    rows
      .slice()
      .sort((a, b) => b[key] - a[key])
      .indexOf(r) + 1
  );
}
// ---- County market page ----
function buildMarket(st, fips) {
  const S = STATES[st],
    rows = countyRows(st),
    AV = COUNTY_AVG[st + '|' + JOB];
  const cand = rows.filter((x) => !x.c.home);
  const r = rows.find((x) => x.fips === fips);
  const c = r.c,
    near = r.near,
    short = shortName(c.name),
    N = cand.length;
  const f = [];
  cand.forEach((x) => {
    x.jobsSel = x.jobs[JOB];
  });
  const jobsRank = rankIn(cand, r, 'jobsSel');
  const jw = jobWord();
  if (near)
    f.push({
      rel: (r.jobs[JOB] - AV.jobs[JOB]) / AV.jobs[JOB],
      up: 'A big ' + jw + 'market',
      down: 'A smaller ' + jw + 'market',
      detail:
        'About ' +
        compactN(r.jobs[JOB]) +
        ' ' +
        jw +
        'jobs a year (' +
        (r.dg && (JOB === 'solar' || JOB === 'battery') ? '2025, CPUC DG Stats' : 'estimate') +
        ') vs ' +
        compactN(AV.jobs[JOB]) +
        ' for an average ' +
        S.name +
        ' county',
    });
  else
    f.push({
      rel: jobsRank <= N * 0.1 ? 0.5 : jobsRank > N * 0.5 ? -0.5 : 0,
      up: 'A big ' + jw + 'market',
      down: 'A small ' + jw + 'market',
      detail:
        'About ' +
        compactN(r.jobs[JOB]) +
        ' ' +
        jw +
        'jobs a year (' +
        (r.dg && (JOB === 'solar' || JOB === 'battery') ? '2025, CPUC DG Stats' : 'estimate') +
        '), #' +
        jobsRank +
        ' of ' +
        N +
        ' ' +
        S.name +
        ' counties',
    });
  if (r.dg && (JOB === 'solar' || JOB === 'all') && r.dg.pv24) {
    const ch = (r.dg.pv25 - r.dg.pv24) / r.dg.pv24;
    f.push({
      rel: ch >= 0.15 ? 0.3 : ch <= -0.15 ? -0.3 : 0,
      up: 'Solar installs are growing here',
      down: 'Solar installs are shrinking here',
      detail:
        r.dg.pv24.toLocaleString('en-US') +
        ' home solar systems in 2024, ' +
        r.dg.pv25.toLocaleString('en-US') +
        ' in 2025 (' +
        (ch >= 0 ? '+' : '−') +
        Math.abs(Math.round(ch * 100)) +
        '%, CPUC DG Stats)',
    });
  }
  if (near) {
    f.push({
      rel: (c.leads - AV.leads) / Math.max(AV.leads, 1),
      up: 'Customers here already ask you for quotes',
      down: 'Few leads from here yet',
      detail:
        plural(c.leads, 'lead') +
        ' from ' +
        short +
        ' you couldn’t serve in the last 12 months vs ' +
        Math.round(AV.leads) +
        ' on average',
    });
    f.push({
      rel: (AV.drive - r.drive) / AV.drive,
      up: 'Close to your current jobs',
      down: 'A long drive for your crews',
      detail:
        'About ' +
        r.drive +
        ' min from Orange County vs ' +
        Math.round(AV.drive) +
        ' min on average',
    });
  }
  if (AV.sappShare > 0.05)
    f.push({
      rel: (r.sappShare - AV.sappShare) / AV.sappShare,
      up: 'Most permit offices issue instant permits',
      down: 'Fewer instant permits',
      detail:
        r.sapp +
        ' of ' +
        r.ahjTotal +
        ' permit offices are on SolarAPP+ (' +
        pct(r.sappShare) +
        ') vs ' +
        pct(AV.sappShare) +
        ' on average',
    });
  else if (r.sapp > 0)
    f.push({
      rel: 0.3,
      up: 'Some instant permits, which are rare in ' + S.name,
      down: '',
      detail: r.sapp + ' of ' + r.ahjTotal + ' permit offices are on SolarAPP+',
    });
  f.push({
    rel: AV.knownShare ? (r.knownShare - AV.knownShare) / AV.knownShare : 0,
    up:
      r.knownShare >= 0.5
        ? 'Permit rules are on file for most offices'
        : 'More permit offices researched than most counties',
    down: 'Most permit offices not researched yet',
    detail:
      r.known +
      ' of ' +
      r.ahjTotal +
      ' permit offices have requirements on file (' +
      pct(r.knownShare) +
      ') vs ' +
      pct(AV.knownShare) +
      ' on average',
  });
  f.push({
    rel: (AV.uTotal - r.uTotal) / AV.uTotal,
    up: r.uTotal === 1 ? 'Only one utility to learn' : 'Few utilities to learn',
    down: 'Many utilities, each with its own process',
    detail:
      plural(r.uTotal, 'utility', 'utilities') +
      (r.uTotal === 1 ? ' serves ' : ' serve ') +
      short +
      ' vs ' +
      Math.round(AV.uTotal) +
      ' on average',
  });
  const gapsU = r.us.filter((u) => u.status !== 'researched');
  const gapsA = c.ahj.filter((x) => !x[2]);
  if (gapsU.length)
    f.push({
      rel: -0.2 - gapsU.length * 0.05,
      up: '',
      down:
        gapsU.length === 1
          ? 'A utility hasn’t been researched'
          : 'Some utilities haven’t been researched',
      detail:
        listJoin(
          gapsU.map((u) => u.name),
          3,
        ) +
        (gapsU.length === 1 ? ' has' : ' have') +
        ' no interconnection process on file',
    });
  const open = c.incentives.filter((i) => i.status === 'Open');
  if (open.length)
    f.push({
      rel: 0.2,
      up: open.length === 1 ? 'An incentive is open' : 'Incentives are open',
      down: '',
      detail: open.map((i) => i.program + ' (' + i.key + ')').join('; '),
    });
  const item = (x) => {
    const up = x.rel >= 0;
    return {
      title: up ? x.up : x.down,
      detail: x.detail,
      icon: up ? 'trend-up' : 'trend-down',
      color: up ? 'var(--status-success-text)' : 'var(--status-danger-text)',
      bg: up ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
    };
  };
  const good = f
    .filter((x) => x.rel >= 0.15)
    .sort((a, b) => b.rel - a.rel)
    .slice(0, 3)
    .map(item);
  const bad = f
    .filter((x) => x.rel <= -0.15)
    .sort((a, b) => a.rel - b.rel)
    .slice(0, 3)
    .map(item);
  const status = statusOf(r.fit);
  let groups = (
    status.tone === 'warning'
      ? [
          { label: 'In the way', items: bad },
          { label: 'In your favour', items: good },
        ]
      : [
          { label: 'In your favour', items: good },
          { label: 'In the way', items: bad },
        ]
  ).filter((g) => g.items.length);
  if (!groups.length)
    groups = [
      {
        label: 'Nothing stands out',
        items: [
          {
            title: 'In line with the other counties',
            detail: 'No single factor differs much from the average county here.',
            icon: 'minus',
            color: 'var(--status-neutral-text)',
            bg: 'var(--status-neutral-bg)',
          },
        ],
      },
    ];
  const mixed = good.length > 0 && bad.length > 0;
  const headline =
    status.tone === 'brand'
      ? mixed
        ? 'Why ' + short + ' is a strong fit, and what to watch'
        : 'Why ' + short + ' is a strong fit'
      : status.tone === 'warning'
        ? 'Why ' + short + ' is harder to enter'
        : 'What’s working in ' + short + ', and what isn’t';
  const signed = (x, unit) => (x === 0 ? 'Same as avg' : (x > 0 ? '+' : '−') + Math.abs(x) + unit);
  const stats = [
    {
      label: 'Market fit',
      value: r.fit + ' / 100',
      delta: '#' + rankIn(cand, r, 'fit') + ' of ' + N + ' counties',
      dir: r.fit >= AV.fit ? 'up' : 'down',
      foot: 'Demand ' + r.demand + ' · Ease of entry ' + r.ease,
    },
    {
      label: (JOB === 'all' ? 'Jobs' : JOB_LABEL[JOB] + ' jobs') + ' per year',
      value: compactN(r.jobs[JOB]),
      delta: '#' + jobsRank + ' of ' + N + ' counties',
      dir: jobsRank <= N / 2 ? 'up' : 'down',
      foot:
        r.dg && (JOB === 'solar' || JOB === 'battery')
          ? JOB === 'solar'
            ? 'Real, 2025 (CPUC DG Stats) · 2024: ' +
              r.dg.pv24.toLocaleString('en-US') +
              ' · 2026 to Sep: ' +
              r.dg.pv26.toLocaleString('en-US')
            : 'Real, 2025 (CPUC DG Stats) · home batteries, PG&E / SCE / SDG&E customers'
          : r.dg && JOB === 'all'
            ? 'Solar and battery real (DG Stats 2025); roofing and HVAC estimated'
            : 'Estimate · ' +
              compactN(r.noSolar) +
              ' homes without solar (' +
              (r.adoptKnown
                ? pct(r.adopt) + ' solar, ' + r.adoptSource
                : '~' + pct(r.adopt) + ' solar, assumed') +
              ')',
    },
    {
      label: 'Instant permits',
      value: pct(r.sappShare),
      delta: signed(Math.round((r.sappShare - AV.sappShare) * 100), ' pts vs avg'),
      dir: r.sappShare >= AV.sappShare ? 'up' : 'down',
      foot: r.sapp + ' of ' + r.ahjTotal + ' permit offices on SolarAPP+',
    },
    near
      ? {
          label: 'Leads you couldn’t serve',
          value: String(c.leads),
          delta: signed(Math.round(c.leads - AV.leads), ' vs avg'),
          dir: c.leads >= AV.leads ? 'up' : 'down',
          foot: 'Last 12 months (mock)',
        }
      : {
          label: 'Permit offices researched',
          value: pct(r.knownShare),
          delta: signed(Math.round((r.knownShare - AV.knownShare) * 100), ' pts vs avg'),
          dir: r.knownShare >= AV.knownShare ? 'up' : 'down',
          foot: r.known + ' of ' + r.ahjTotal + ' have requirements on file',
        },
  ];
  // Utilities: what working with each one is like, biggest first. From the database: the state interconnection rule it
  // follows (badge: r), approval timeline (t: published, else the team's estimate, ts 't'), pre-approval (pre), export
  // credit (x), panel upgrade process (m), its interconnection page (l), and open rebates on this page.
  // Utilities with nothing on file collapse into one line (unknownUtils) with a Request research action.
  const RULE_TONE = (x) => (x === 'Own rules' ? 'neutral' : x ? 'brand' : 'warning');
  const onFile = (u) => u.status !== 'none' || u.t || u.l;
  const openInc = c.incentives.filter((i) => i.status === 'Open' || i.status === 'Waitlist');
  const incFor = (u) =>
    openInc
      .filter((i) => i.key !== 'ALL' && u.name.toLowerCase().includes(i.key.toLowerCase()))
      .map((i) => i.program.replace(/^SGIP: /, 'SGIP ') + (i.status === 'Waitlist' ? ' (waitlist)' : ''));
  const utilities = r.us
    .filter(onFile)
    .sort((a, b) => (b.homes || 0) - (a.homes || 0))
    .map((u) => {
      const facts = [];
      facts.push({
        label: 'Approval',
        value: u.t
          ? u.t + (u.ts === 't' ? ' (team estimate)' : '') + (u.pre ? '. Pre-approval needed before install' : '')
          : u.pre
            ? 'Pre-approval needed before install; no timeline on file'
            : 'No timeline on file',
      });
      if (u.x) facts.push({ label: 'Export credit', value: u.x });
      if (u.m) facts.push({ label: 'Panel upgrades', value: u.m });
      const inc = incFor(u);
      if (inc.length) facts.push({ label: 'Rebates', value: listJoin(inc, 2) });
      if (u.portal) facts.push({ label: 'Apply through', value: u.portal });
      return {
        name: u.name,
        sub: [u.type, u.homes ? compactN(u.homes) + ' homes served' : '', u.adopt != null ? pct(u.adopt) + ' have solar' : '']
          .filter(Boolean)
          .join(' · '),
        facts,
        hasLink: !!u.l,
        url: u.l || '',
        linkText: 'Open ' + u.name.replace(/ \(.*\)$/, '') + '’s interconnection page',
        badge: { label: u.r || 'Rule unclear', tone: RULE_TONE(u.r) },
      };
    });
  const unknownU = r.us.filter((u) => !onFile(u)).sort((a, b) => (b.homes || 0) - (a.homes || 0));
  const unknownHomes = unknownU.reduce((t, u) => t + (u.homes || 0), 0);
  const ahj = c.ahj.map((x) => ({
    name: x[0],
    sub: x[1]
      ? 'Instant permit through SolarAPP+' + (x[3] ? ' · ' + x[3] : '')
      : x[2]
        ? x[3] || 'Requirements on file'
        : 'No permit requirements on file',
    badge: x[1]
      ? { label: 'Instant permit', tone: 'brand' }
      : x[2]
        ? { label: 'Rules on file', tone: 'neutral' }
        : { label: 'Not researched', tone: 'warning' },
  }));
  const active = c.incentives
    .filter((i) => i.status === 'Open' || i.status === 'Waitlist')
    .map((i) => ({
      name: i.program,
      sub: [
        i.key === 'ALL' ? 'All utilities' : i.key,
        i.amount,
        /^Y/.test(i.pre) ? 'Reserve before install' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      badge:
        i.status === 'Open'
          ? { label: 'Open', tone: 'brand' }
          : { label: 'Waitlist', tone: 'warning' },
    }));
  const closed = [
    ...new Set(c.incentives.filter((i) => i.status === 'Closed').map((i) => i.program)),
  ];
  const portals = [...new Set(r.us.filter((u) => u.portal).map((u) => u.name + ': ' + u.portal))];
  const steps = [];
  if (!near)
    steps.push({
      title: 'Line up a local crew or subcontractor',
      detail:
        'You have no jobs in ' +
        S.name +
        ' today, so installs here need a crew based in or near ' +
        short +
        '.',
    });
  steps.push({
    title: 'Confirm the serving utility for each address',
    detail:
      'The sheet matches utilities to counties approximately (EIA service territory), so check the customer’s bill before you design.',
  });
  if (gapsU.length)
    steps.push({
      title:
        gapsU.length === 1
          ? 'Research ' + gapsU[0].name
          : 'Research ' + plural(gapsU.length, 'utility', 'utilities'),
      detail:
        gapsU.length === 1
          ? 'No interconnection process, portal or timeline on file yet.'
          : listJoin(
              gapsU.map((u) => u.name),
              4,
            ) + ': no interconnection process on file yet.',
    });
  if (gapsA.length)
    steps.push({
      title: 'Research ' + plural(gapsA.length, 'permit office') + ' with no rules on file',
      detail:
        listJoin(
          gapsA.map((x) => x[0]),
          6,
        ) + '.',
    });
  if (portals.length)
    steps.push({ title: 'Set up utility portal accounts', detail: listJoin(portals, 4) + '.' });
  steps.push({
    title: 'Get the internal approval before the first submittal',
    detail: 'Same gate as today: prep checklist complete, approver and date recorded, then submit.',
  });
  c.flags.forEach((t) => steps.push({ title: 'Check a data flag', detail: t }));
  // Location: this county among its neighbours in the same state; in your home state, the counties you sell in are grey.
  const me = C_SHAPE[fips];
  const b = me.b,
    w = b[2] - b[0],
    h = b[3] - b[1],
    pad = Math.max(w, h) * 1.2 + 4;
  const box = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
  const loc = rows
    .map((x) => ({ x, s: C_SHAPE[x.fips] }))
    .filter(
      ({ s }) => s && s.b[2] >= box[0] && s.b[0] <= box[2] && s.b[3] >= box[1] && s.b[1] <= box[3],
    )
    .map(({ x, s }) => ({
      d: s.d,
      fill: x.fips === fips ? 'var(--chart-seq-2)' : x.c.home ? HOME_FILL : 'var(--surface-sunken)',
      stroke: x.fips === fips ? 'var(--text-strong)' : 'var(--border-default)',
      sw: x.fips === fips ? 2 : 1,
    }))
    .sort((p, q) => p.sw - q.sw);
  return {
    name: c.name + (near ? '' : ', ' + S.st),
    short,
    status,
    headline,
    groups,
    stats,
    // Jobs per year by job type: this county vs the average county it's compared with (estimates).
    jobsChart: {
      title: 'Jobs per year by job type',
      subtitle: r.dg
        ? 'Solar and battery: real 2025 installs (CPUC DG Stats) · roofing and HVAC: estimates'
        : 'Estimated market',
      data: JOB_KEYS.map((k) => ({
        label: JOB_LABEL[k],
        county: r.jobs[k],
        avg: Math.round(AV.jobs[k]),
      })),
      series: [
        { key: 'county', label: short, color: 'var(--chart-seq-2)' },
        { key: 'avg', label: 'Average county', color: 'var(--chart-other)' },
      ],
    },
    jobLabel: JOB === 'all' ? '' : JOB_LABEL[JOB],
    compareText: near
      ? 'Compared with the other ' + S.name + ' counties you don’t sell in yet.'
      : 'Compared with the other counties in ' + S.name + '.',
    locNote: near ? 'Grey: counties you sell in today.' : '',
    subline: [
      S.name,
      plural(r.uTotal, 'utility', 'utilities'),
      plural(c.ahj.length, 'permit office'),
      'Data as of ' + AS_OF,
    ].join(' · '),
    utilities,
    hasUnknownUtils: unknownU.length > 0,
    unknownUtils: unknownU.length
      ? plural(unknownU.length, 'utility', 'utilities') +
        (unknownHomes ? ' (' + compactN(unknownHomes) + ' homes)' : '') +
        (unknownU.length === 1 ? ' has' : ' have') +
        ' no process on file yet: ' +
        listJoin(unknownU.map((u) => u.name), 3) +
        '.'
      : '',
    ahj,
    incentives: active,
    closedNote: closed.length ? 'Closed: ' + closed.join('; ') + '.' : '',
    rules: c.rules.map((x) => ({
      title: x.title,
      text: x.text,
      badge: x.known
        ? { label: 'On file', tone: 'brand' }
        : { label: 'State rules only', tone: 'neutral' },
    })),
    steps: steps.map((s, i) => Object.assign({ n: i + 1 }, s)),
    locatorBox: box.map((x, i) => +(i < 2 ? x : x - box[i - 2]).toFixed(1)).join(' '),
    loc,
  };
}
// ---- Map framing ----
function fitBox(b, padFrac) {
  let w = b[2] - b[0],
    h = b[3] - b[1];
  const p = Math.max(w, h) * (padFrac ?? 0.08);
  let x = b[0] - p,
    y = b[1] - p;
  w += 2 * p;
  h += 2 * p;
  const ar = W / H;
  if (w / h > ar) {
    const nh = w / ar;
    y -= (nh - h) / 2;
    h = nh;
  } else {
    const nw = h * ar;
    x -= (nw - w) / 2;
    w = nw;
  }
  return [x, y, w, h];
}
const US_BOX = [0, 0, W, H];
const NEAR_BOX = fitBox(
  SOCAL.map((f) => C_SHAPE[f].b).reduce((a, b) => [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[2], b[2]),
    Math.max(a[3], b[3]),
  ]),
  0.04,
);
const START = { level: 'state', st: HOME_ST, vb: NEAR_BOX, near: true };
const ZOOM_STEP = 1.6,
  MIN_W = W / 40;
// Keep at least a fifth of the view on the map while panning.
function clampBox(b) {
  const [x, y, w, h] = b;
  return [
    Math.min(W - w * 0.2, Math.max(-w * 0.8, x)),
    Math.min(H - h * 0.2, Math.max(-h * 0.8, y)),
    w,
    h,
  ];
}
export class NewMarketsLogic extends DcLogic {
  state = {
    level: START.level,
    st: START.st,
    near: true,
    vb: START.vb,
    view: 'fit',
    hover: null,
    showAll: false,
  };
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey)
      this.setState({
        level: START.level,
        st: START.st,
        near: true,
        vb: START.vb,
        view: 'fit',
        hover: null,
        showAll: false,
      });
  }
  // Animate the viewBox to a new frame (skipped when the viewer prefers reduced motion).
  zoomTo(next, target) {
    const from = this.state.vb.slice();
    let reduce = false;
    try {
      reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {}
    this.setState(Object.assign({ hover: null, showAll: false }, next));
    if (reduce || typeof requestAnimationFrame === 'undefined') {
      this.setState({ vb: target });
      return;
    }
    const t0 = Date.now(),
      dur = 420;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = () => {
      const t = Math.min(1, (Date.now() - t0) / dur),
        e = ease(t);
      this.setState({ vb: from.map((v, i) => v + (target[i] - v) * e) });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  goUS = () => this.zoomTo({ level: 'us', st: null, near: false }, US_BOX);
  goState = (st) => this.zoomTo({ level: 'state', st, near: false }, fitBox(ST_SHAPE[st].b));
  goNear = () => this.zoomTo({ level: 'state', st: HOME_ST, near: true }, NEAR_BOX);
  // + / − zoom around the centre of the current view. Zooming in goes as far as 1/40 of the US width (a single small county);
  // zooming out past the whole country goes back to the US level.
  zoomBy = (factor) => {
    const vb = this.state.vb;
    const w = Math.min(W, Math.max(MIN_W, vb[2] * factor)),
      h = (w * H) / W;
    const cx = vb[0] + vb[2] / 2,
      cy = vb[1] + vb[3] / 2;
    const target = w >= W - 0.5 ? US_BOX.slice() : clampBox([cx - w / 2, cy - h / 2, w, h]);
    const next =
      factor > 1 && w >= W * 0.95 && this.state.level !== 'us'
        ? { level: 'us', st: null, near: false }
        : {};
    this.zoomTo(next, target);
  };
  zoomIn = () => this.zoomBy(1 / ZOOM_STEP);
  zoomOut = () => this.zoomBy(ZOOM_STEP);
  // Drag to pan. A drag of more than 4px doesn't count as a click, so it never zooms into a state or opens a county by accident.
  onPanStart = (e) => {
    if (e.button != null && e.button !== 0) return;
    const el = e.currentTarget;
    this._pan = {
      x: e.clientX,
      y: e.clientY,
      vb: this.state.vb.slice(),
      wPx: el.getBoundingClientRect().width || 480,
    };
    this._dragged = false;
  };
  onPanMove = (e) => {
    const p = this._pan;
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!this._dragged && Math.abs(dx) + Math.abs(dy) < 4) return;
    this._dragged = true;
    const u = p.vb[2] / p.wPx;
    this.setState({
      vb: clampBox([p.vb[0] - dx * u, p.vb[1] - dy * u, p.vb[2], p.vb[3]]),
      hover: null,
    });
  };
  onPanEnd = () => {
    this._pan = null;
    setTimeout(() => {
      this._dragged = false;
    }, 0);
  };
  guard = (fn) => () => {
    if (!this._dragged) fn();
  };
  renderVals() {
    const { level, st, vb, near } = this.state;
    JOB = JOB_LABEL[this.props.jobType] ? this.props.jobType : 'all';
    const SRo = stateRows(),
      STATE_ROWS = SRo.rows,
      STATE_BY = SRo.by,
      jw = jobWord();
    const view = VIEW[this.state.view] ? this.state.view : 'fit';
    const V = VIEW[view];
    const dark = (this.props.theme ?? 'Light') === 'Dark';
    const k = vb[2] / 480; // viewBox units per screen pixel, roughly, for a ~480px-wide map
    const hover = this.state.hover;
    const rows = level === 'state' ? countyRows(st) : null;
    const S = st ? STATES[st] : null;
    // States layer
    const stateFill = (r) => (r.home ? HOME_FILL : SEQ[binOf(r[view])]);
    // Alaska and Hawaii are drawn as insets beside Texas in this projection, so they're hidden when zoomed into another state.
    const stateShapes = SHAPES.states
      .filter(
        (s) =>
          FIPS_ST[s.fips] &&
          (level === 'us' || ['AK', 'HI'].indexOf(FIPS_ST[s.fips]) < 0 || FIPS_ST[s.fips] === st),
      )
      .map((s) => {
        const code = FIPS_ST[s.fips],
          r = STATE_BY[code];
        const isCur = level === 'state' && code === st;
        return {
          d: s.d,
          fill:
            level === 'us'
              ? stateFill(r)
              : isCur && !rows
                ? 'var(--surface-hover)'
                : isCur
                  ? 'none'
                  : 'var(--surface-sunken)',
          stroke: isCur ? 'var(--text-strong)' : 'var(--border-default)',
          sw: isCur ? 1.5 : 1,
          events: isCur && rows ? 'none' : 'auto',
          enter: () => this.setState({ hover: 's:' + code }),
          pick: this.guard(() => this.goState(code)),
        };
      });
    // Counties layer (the zoomed-in state, when the database has county data for it)
    let countyShapes = [],
      ranked = [],
      byFips = {};
    if (rows) {
      rows.forEach((r) => {
        byFips[r.fips] = r;
      });
      ranked = rows
        .filter((r) => !r.c.home && (!near || SOCAL.includes(r.fips)))
        .sort((a, b) => b[view] - a[view] || b.fit - a.fit);
      countyShapes = rows
        .filter((r) => C_SHAPE[r.fips])
        .map((r) => ({
          d: C_SHAPE[r.fips].d,
          fill: r.c.home ? HOME_FILL : SEQ[binOf(r[view])],
          cursor: r.c.home ? 'default' : 'pointer',
          enter: () => this.setState({ hover: 'c:' + r.fips }),
          pick: this.guard(() => {
            if (!r.c.home && this.props.onOpenCounty)
              this.props.onOpenCounty(buildMarket(st, r.fips));
          }),
        }));
    }
    // Labels: state postal codes on the US map (large states only); top counties when zoomed in.
    const labels = [];
    const tryLabel = (x, y, text) => {
      if (x < vb[0] || x > vb[0] + vb[2] || y < vb[1] || y > vb[1] + vb[3]) return;
      if (labels.some((l) => Math.abs(l.x - x) < 52 * k && Math.abs(l.y - y) < 16 * k)) return;
      labels.push({ x, y, text, fs: +(11 * k).toFixed(2), hw: +(3 * k).toFixed(2) });
    };
    if (level === 'us')
      SHAPES.states.forEach((s) => {
        const code = FIPS_ST[s.fips];
        if (code && s.b[2] - s.b[0] > 34) tryLabel(s.c[0], s.c[1], code);
      });
    else if (!rows) tryLabel(ST_SHAPE[st].c[0], ST_SHAPE[st].c[1], S.name);
    // Zoomed in closer than the state (or Near you) frame: name every county in view, best scores first, skipping overlaps.
    const frameW = near ? NEAR_BOX[2] : st ? fitBox(ST_SHAPE[st].b)[2] : W;
    const close = rows && vb[2] < frameW * 0.6;
    if (rows && close)
      rows
        .slice()
        .sort((a, b) => b[view] - a[view])
        .forEach((r) => {
          const s = C_SHAPE[r.fips];
          if (s) tryLabel(s.c[0], s.c[1], shortName(r.c.name));
        });
    else if (rows)
      (near ? rows.filter((r) => SOCAL.includes(r.fips)) : ranked.slice(0, 8)).forEach((r) => {
        const s = C_SHAPE[r.fips];
        if (s) tryLabel(s.c[0], s.c[1], shortName(r.c.name));
      });
    // Tooltip
    let tip = null,
      activeD = '';
    const place = (c) => {
      const cx = ((c[0] - vb[0]) / vb[2]) * 100,
        cy = ((c[1] - vb[1]) / vb[3]) * 100;
      // In the top half of the map the tooltip opens below the point, in the bottom half above it, so it never runs off the top.
      return {
        left: cx,
        top: cy,
        transform: cy < 50 ? 'translate(-50%, 16px)' : 'translate(-50%, calc(-100% - 16px))',
        visible: cx >= 0 && cx <= 100 && cy >= 0 && cy <= 100,
      };
    };
    if (hover && hover.startsWith('s:')) {
      const code = hover.slice(2),
        r = STATE_BY[code],
        s = ST_SHAPE[code],
        p = place(s.c);
      if (p.visible && !(level === 'state' && code === st && rows)) {
        activeD = s.d;
        tip = Object.assign(p, {
          name: r.s.name,
          fill: level === 'us' ? stateFill(r) : 'var(--surface-sunken)',
          canOpen: true,
          openText: 'Select to zoom in',
          primaryLabel: r.home ? 'Your state' : V.label,
          primary: r[view] + ' / 100',
          extra: [
            {
              label: (JOB === 'all' ? 'Jobs' : JOB_LABEL[JOB] + ' jobs') + ' per year (est.)',
              value: compactN(r.jobs[JOB]),
            },
            { label: 'Utilities researched', value: pct(r.s.uResShare) + ' of homes' },
            {
              label: 'Permit offices researched',
              value: r.s.nA
                ? r.s.known.toLocaleString('en-US') + ' of ' + r.s.nA.toLocaleString('en-US')
                : 'None yet',
            },
            { label: 'Data', value: COVERAGE[r.s.cov].short },
          ],
        });
      }
    } else if (hover && hover.startsWith('c:') && rows) {
      const r = byFips[hover.slice(2)],
        s = C_SHAPE[hover.slice(2)];
      if (r && s) {
        const p = place(s.c);
        if (p.visible) {
          activeD = r.c.home ? '' : s.d;
          tip = Object.assign(p, {
            name: r.c.name,
            fill: r.c.home ? HOME_FILL : SEQ[binOf(r[view])],
            canOpen: !r.c.home && !!this.props.onOpenCounty,
            openText: 'Select for details',
            primaryLabel: r.c.home ? 'You already sell here' : V.label,
            primary: r.c.home ? '' : r[view] + ' / 100',
            extra: r.c.home
              ? r.mine
                ? [
                    { label: 'Your ' + jw + 'jobs this year', value: String(r.mine[JOB]) },
                    {
                      label:
                        'Market, ' +
                        jw +
                        'jobs per year' +
                        (r.dg && (JOB === 'solar' || JOB === 'battery') ? '' : ' (est.)'),
                      value: compactN(r.jobs[JOB]),
                    },
                    {
                      label: 'Your share',
                      value: r.jobs[JOB]
                        ? Math.round((r.mine[JOB] / r.jobs[JOB]) * 100) + '%'
                        : 'None',
                    },
                  ]
                : []
              : r.near
                ? [
                    {
                      label:
                        (JOB === 'all' ? 'Jobs' : JOB_LABEL[JOB] + ' jobs') + ' per year (est.)',
                      value: compactN(r.jobs[JOB]),
                    },
                    { label: 'Instant permits', value: r.sapp + ' of ' + r.ahjTotal },
                    { label: 'Leads you couldn’t serve', value: String(r.c.leads) },
                    { label: 'Drive from Orange County', value: r.drive + ' min' },
                  ]
                : [
                    {
                      label:
                        (JOB === 'all' ? 'Jobs' : JOB_LABEL[JOB] + ' jobs') + ' per year (est.)',
                      value: compactN(r.jobs[JOB]),
                    },
                    { label: 'Permit offices researched', value: r.known + ' of ' + r.ahjTotal },
                    { label: 'Utilities', value: String(r.uTotal) },
                  ],
          });
        }
      }
    }
    // Ranked list: states on the US map, counties when zoomed in.
    let list = [],
      listTitle = '',
      total = 0;
    const row = (key, name, sub, score, on, pick, enter, aria) => ({
      rank: 0,
      name,
      sub,
      valueLabel: String(score),
      share: Math.max(4, score),
      fill: SEQ[binOf(score)],
      bg: on ? 'var(--surface-hover)' : 'transparent',
      border: on ? 'var(--border-brand)' : 'transparent',
      pick,
      enter,
      aria,
      key,
    });
    if (level === 'us') {
      const rs = STATE_ROWS.filter((r) => !r.home).sort(
        (a, b) => b[view] - a[view] || b.fit - a.fit,
      );
      total = rs.length;
      listTitle = V.states;
      list = rs.map((r) =>
        row(
          r.s.st,
          r.s.name,
          '~' + compactN(r.jobs[JOB]) + ' ' + jw + 'jobs/yr · ' + COVERAGE[r.s.cov].short,
          r[view],
          hover === 's:' + r.s.st,
          () => this.goState(r.s.st),
          () => this.setState({ hover: 's:' + r.s.st }),
          'Zoom into ' + r.s.name + ', ' + V.label.toLowerCase() + ' ' + r[view] + ' out of 100',
        ),
      );
    } else if (rows) {
      total = ranked.length;
      listTitle = V.counties + (near ? ' near you' : ' in ' + S.name);
      list = ranked.map((r) =>
        row(
          r.fips,
          r.c.name,
          r.near
            ? '~' +
                compactN(r.jobs[JOB]) +
                ' ' +
                jw +
                'jobs/yr · ' +
                plural(r.c.leads, 'lead') +
                ' · ' +
                r.drive +
                ' min away'
            : '~' +
                compactN(r.jobs[JOB]) +
                ' ' +
                jw +
                'jobs/yr · ' +
                r.known +
                ' of ' +
                r.ahjTotal +
                ' permit offices researched',
          r[view],
          hover === 'c:' + r.fips,
          () => {
            if (this.props.onOpenCounty) this.props.onOpenCounty(buildMarket(st, r.fips));
          },
          () => this.setState({ hover: 'c:' + r.fips }),
          'Details for ' + r.c.name + ', ' + V.label.toLowerCase() + ' ' + r[view] + ' out of 100',
        ),
      );
    }
    list.forEach((x, i) => {
      x.rank = i + 1;
    });
    const shown = this.state.showAll ? list : list.slice(0, 10);
    // Coverage line under the breadcrumb
    const cov =
      level === 'us'
        ? {
            label: 'United States',
            tone: 'neutral',
            text:
              'County detail for ' +
              STATE_ROWS.filter((r) => r.s.cov !== 'utilities').length +
              ' states (California deepest); utilities and state rules for all 50 and DC. Select a state to zoom in.',
          }
        : Object.assign({}, COVERAGE[S.cov], {
            text:
              S.cov === 'utilities'
                ? 'The database has ' +
                  S.nU +
                  ' ' +
                  S.name +
                  ' utilities and its state rule, but no permit offices or county matches yet.'
                : (S.cov === 'partial'
                    ? 'Ease of entry here is mostly what hasn’t been researched yet, not what’s hard. '
                    : '') +
                  S.known.toLocaleString('en-US') +
                  ' of ' +
                  S.nA.toLocaleString('en-US') +
                  ' permit offices researched' +
                  (near
                    ? '. Showing the counties near you; zoom out to see all of California.'
                    : '.'),
          });
    const noCounty = level === 'state' && !rows;
    const UST = {
      researched: { label: 'Researched', tone: 'brand' },
      partial: { label: 'Partly researched', tone: 'neutral' },
      none: { label: 'Not researched', tone: 'warning' },
    };
    return {
      themeAttr: dark ? 'dark' : 'light',
      view,
      viewTabs: Object.keys(VIEW).map((x) => ({ value: x, label: VIEW[x].tab })),
      onView: (v) => this.setState({ view: v && v.target ? v.target.value : v, hover: null }),
      subtitle:
        (level === 'us' ? 'United States' : near ? 'Near you · Southern California' : S.name) +
        (JOB === 'all' ? '' : ' · ' + JOB_LABEL[JOB]) +
        ' · ' +
        V.label +
        ' score, 0–100',
      valueLabel:
        level === 'us'
          ? total - 1 + ' states + DC'
          : rows
            ? plural(total, 'county', 'counties')
            : '',
      isUS: level === 'us',
      notUS: level !== 'us',
      crumb: level === 'us' ? '' : near ? 'California · near you' : S.name,
      notNear: !(level === 'state' && near),
      goUS: this.goUS,
      goNear: this.goNear,
      zoomIn: this.zoomIn,
      zoomOut: this.zoomOut,
      canZoomIn: vb[2] > MIN_W + 0.5,
      canZoomOut: vb[2] < W - 0.5,
      zoomInOff: !(vb[2] > MIN_W + 0.5),
      zoomOutOff: !(vb[2] < W - 0.5),
      onPanStart: this.onPanStart,
      onPanMove: this.onPanMove,
      onPanEnd: this.onPanEnd,
      coverage: cov,
      viewBox: vb.map((v) => +v.toFixed(2)).join(' '),
      aspect: W + ' / ' + H,
      mapLabel:
        (level === 'us' ? 'Map of the United States' : 'Map of ' + S.name + ' counties') +
        ' shaded by ' +
        V.label.toLowerCase() +
        ' score. Select an area to zoom in; scores are in the ranked list.',
      stateShapes,
      countyShapes,
      labels,
      activeD,
      hasTip: !!tip,
      tip: tip || {},
      leave: () => this.setState({ hover: null }),
      legendTitle: V.label + ' score',
      legend: BANDS.map((b, i) => ({ color: SEQ[3 - i], label: b.label })),
      hasHome: level === 'us' || (rows && rows.some((r) => r.c.home)),
      homeLabel: level === 'us' ? 'Your state' : 'You sell here',
      hasList: !noCounty,
      listTitle,
      list: shown,
      chevSize: 16,
      canExpand: list.length > 10,
      expandLabel: this.state.showAll ? 'Show top 10' : 'Show all ' + list.length,
      expandIcon: this.state.showAll ? 'chevron-up' : 'chevron-down',
      toggleAll: () => this.setState((s) => ({ showAll: !s.showAll })),
      noCounty,
      stateInfo: noCounty
        ? {
            title: 'No county data for ' + S.name + ' yet',
            body:
              'Scores here are for the whole state: ' +
              STATE_BY[st].fit +
              ' market fit (demand ' +
              STATE_BY[st].demand +
              ', ease of entry ' +
              STATE_BY[st].ease +
              '). Ask the database owner to add ' +
              S.name +
              '’s permit offices and county crosswalk to rank its counties.',
            rule: S.rule
              ? 'State interconnection rule: ' + S.rule
              : 'No statewide interconnection rule on file.',
            utilities: S.top.map((u) => ({
              name: u.name,
              sub: u.type + (u.homes ? ' · ' + compactN(u.homes) + ' homes served' : ''),
              badge: UST[u.status],
            })),
          }
        : { title: '', body: '', rule: '', utilities: [] },
      sourceNote:
        'Utilities, permit offices, incentives and requirements: Utility Interconnection & MPU Database, ' +
        AS_OF +
        '. Jobs per year are estimates from Census population, EIA solar adoption and typical replacement rates.' +
        (level === 'state' && near
          ? ' Leads are mock; drive times are straight-line estimates.'
          : ''),
    };
  }
}
