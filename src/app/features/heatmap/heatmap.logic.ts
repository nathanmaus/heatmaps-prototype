// @ts-nocheck
/*
 * View logic for the Performance by zip code card, ported from the Claude Design prototype (Heatmap.dc.html).
 * The logic is unchanged: it turns props + state into the values the template shows (renderVals). Its data is
 * mock (see README, "Data"), and it is loosely typed on purpose: replace it with typed services as each piece is
 * wired to SubHub's APIs, rather than tightening the mock.
 */
import { DcLogic } from '../../shared/dc-logic';
import GEO from './data/geo.json';

const RANGE_LABEL = {
  week: 'This week',
  month: 'This month',
  quarter: 'This quarter',
  year: 'This year',
};
// ---- Job type filter (mock) ----
// Each zip's jobs are split across trades like Seamless Home's real pipeline (SubHub, via Gandolf): about 72% solar, 26% battery,
// 2% roofing, no HVAC yet. HVAC keeps a sliver so the Job type filter still has something to show.
// 'all' returns the zip's full numbers unchanged; the trades always add back up to it.
const JOB_LABEL = {
  all: 'All job types',
  solar: 'Solar',
  roofing: 'Roofing',
  battery: 'Battery',
  hvac: 'HVAC',
};
const JOB_KEYS = ['solar', 'roofing', 'battery', 'hvac'];
const JOB_PRICE = { solar: 1, roofing: 0.75, battery: 0.55, hvac: 0.45 };
const JOB_SPEED = { solar: 1.1, roofing: 0.55, battery: 0.75, hvac: 0.5 };
let JOB = 'all';
function jobShares(zip) {
  const w = {
    solar: 0.62 + rnd(zip, 'js') * 0.2,
    roofing: 0.01 + rnd(zip, 'jr') * 0.03,
    battery: 0.18 + rnd(zip, 'jb') * 0.16,
    hvac: 0.004 + rnd(zip, 'jh') * 0.01,
  };
  const s = JOB_KEYS.reduce((a, k) => a + w[k], 0);
  JOB_KEYS.forEach((k) => {
    w[k] /= s;
  });
  return w;
}
// Largest-remainder split, so the trades' counts add back up to the zip's total.
function splitCount(count, zip, salt) {
  const w = jobShares(zip);
  const out = {};
  let used = 0;
  const rem = JOB_KEYS.map((k) => {
    const x = count * w[k];
    out[k] = Math.floor(x);
    used += out[k];
    return [k, x - out[k] + rnd(zip + salt, k) * 1e-6];
  });
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0; i < count - used; i++) out[rem[i][0]]++;
  return out;
}
// Revenue for the selected job type: [gross amount, jobs].
function R(z, range) {
  const base = z.r[range];
  if (JOB === 'all') return base;
  if (!base[1]) return [0, 0];
  const jobs = splitCount(base[1], z.zip, range + 'r');
  const n = jobs[JOB];
  if (!n) return [0, 0];
  const wsum = JOB_KEYS.reduce((a, k) => a + jobs[k] * JOB_PRICE[k], 0);
  return [Math.round((base[0] * n * JOB_PRICE[JOB]) / wsum / 10) * 10, n];
}
// Net profit (mock): gross × a margin seeded per zip, shifted by trade. [net profit, jobs].
// For All job types it's the sum of the four trades, so the trades always add back up to it.
const JOB_MARGIN = { solar: 1, roofing: 0.85, battery: 1.15, hvac: 0.9 };
function marginFor(zip, k) {
  return Math.min(0.4, (0.12 + rnd(zip, 'nm') * 0.22) * JOB_MARGIN[k]);
}
function N(z, range) {
  const keep = JOB;
  const keys = keep === 'all' ? JOB_KEYS : [keep];
  let net = 0,
    jobs = 0;
  keys.forEach((k) => {
    JOB = k;
    const r = R(z, range);
    net += r[0] * marginFor(z.zip, k);
    jobs += r[1];
  });
  JOB = keep;
  return [Math.round(net / 10) * 10, jobs];
}
// Proposal to install for the selected job type: [median days, installs, fastest, slowest].
function T(z, range) {
  const base = z.t[range];
  if (JOB === 'all') return base;
  if (!base[1]) return [0, 0, 0, 0];
  const inst = splitCount(base[1], z.zip, range + 't');
  const n = inst[JOB];
  if (!n) return [0, 0, 0, 0];
  const f = JOB_SPEED[JOB];
  const med = Math.max(5, Math.round(base[0] * f));
  if (n === 1) return [med, 1, med, med];
  return [
    med,
    n,
    Math.max(5, Math.min(med, Math.round(base[2] * f))),
    Math.max(med, Math.round(base[3] * f)),
  ];
}
// Jobs (money views) or installs (Proposal to install) per job type for one zip and date range. Same split as R() and T(), so they add up.
function typeCounts(z, range, rev) {
  if (!z.r) return { solar: 0, roofing: 0, battery: 0, hvac: 0 };
  const base = rev ? z.r[range][1] : z.t[range][1];
  if (!base) return { solar: 0, roofing: 0, battery: 0, hvac: 0 };
  return splitCount(base, z.zip, range + (rev ? 'r' : 't'));
}
const SEQ = [
  'var(--chart-seq-4)',
  'var(--chart-seq-3)',
  'var(--chart-seq-2)',
  'var(--chart-seq-1)',
];
// Each view's 4 map shades are mixed from one semantic chart token: two tints toward the card, the token itself, and
// one shade toward strong text. surface-card and text-strong flip with the theme, so the same ramp works in light
// and dark (the highest bin always has the most contrast), with no raw colour ramps.
const shades = (c) => [
  'color-mix(in srgb, ' + c + ' 35%, var(--surface-card))',
  'color-mix(in srgb, ' + c + ' 65%, var(--surface-card))',
  c,
  'color-mix(in srgb, ' + c + ' 65%, var(--text-strong))',
];
// Gross revenue: chart-3 (violet). Proposal to install: status-success-dot (green, "chart positives").
// Marketing: chart-teal, a new token proposed to the design system (subhub-design-system PR #1).
const VIOLET = shades('var(--chart-3)');
const GREEN = shades('var(--status-success-dot)');
const TEAL = shades('var(--chart-teal)');
const NONE = 'var(--surface-sunken)';
function money(v) {
  return '$' + Math.round(v).toLocaleString('en-US');
}
// Period-to-date range ending today, e.g. "Nov 1 – 30, 2026". Weeks start on Sunday.
function dateRange(range) {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (range === 'week') start.setDate(start.getDate() - start.getDay());
  if (range === 'month') start.setDate(1);
  if (range === 'quarter') start.setMonth(Math.floor(end.getMonth() / 3) * 3, 1);
  if (range === 'year') start.setMonth(0, 1);
  const mon = (d) => d.toLocaleString('en-US', { month: 'short' });
  if (start.toDateString() === end.toDateString())
    return mon(end) + ' ' + end.getDate() + ', ' + end.getFullYear();
  if (start.getMonth() === end.getMonth())
    return mon(start) + ' ' + start.getDate() + ' – ' + end.getDate() + ', ' + end.getFullYear();
  return (
    mon(start) +
    ' ' +
    start.getDate() +
    ' – ' +
    mon(end) +
    ' ' +
    end.getDate() +
    ', ' +
    end.getFullYear()
  );
}
function compact(v) {
  if (v >= 1e6) return '$' + +(v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return '$' + +(v / 1e3).toFixed(1) + 'K';
  return '$' + Math.round(v);
}
// ---- Zip insights (mock metrics, seeded per zip so they stay stable) ----
function rnd(key, salt) {
  let h = 2166136261;
  const s = key + '|' + salt;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}
const STAGES = ['Design', 'Permitting', 'Utility approval', 'Install'];
function metricsFor(z, range) {
  const v = z.r ? R(z, range)[0] : 0;
  const n = z.r ? R(z, range)[1] : 0;
  const t = z.t ? T(z, range) : [0, 0, 0, 0];
  let p, L;
  // Cancellations are grounded in Seamless Home's real pipeline (SubHub, via Gandolf): 109 of 164 projects cancelled, 66%.
  // Each zip varies around that (54–78%). n counts the jobs that stayed (they carry the gross amount); signed includes the ones that later cancelled.
  const cancel = n > 0 ? Math.round(54 + rnd(z.zip, 'cx') * 24) : 0;
  const signed = n > 0 ? Math.max(n, Math.round(n / (1 - cancel / 100))) : 0;
  if (n > 0) {
    const cr = 0.14 + rnd(z.zip, 'cr') * 0.3;
    p = Math.max(signed, Math.round(signed / cr));
    L = Math.max(p, Math.round(p / (0.45 + rnd(z.zip, 'pr') * 0.35)));
  } else {
    L = Math.floor(rnd(z.zip + range, 'l') * 7);
    p = Math.floor(L * rnd(z.zip + range, 'p') * 0.5);
  }
  let stages = null;
  if (t[1] > 0) {
    const cityF = 0.6 + rnd(z.city, 'permit') * 1.0;
    const w = [0.15, 0.35 * cityF, 0.3, 0.2];
    const sum = w.reduce((a, b) => a + b, 0);
    stages = w.map((x) => Math.max(1, Math.round((t[0] * x) / sum)));
  }
  const net = z.r ? N(z, range)[0] : 0;
  return {
    v,
    n,
    p,
    L,
    signed,
    cr: p ? signed / p : 0,
    cancel,
    installs: t[1],
    median: t[0],
    lo: t[2],
    hi: t[3],
    stages,
    net,
    margin: v ? net / v : 0,
  };
}
function companyAvg(range) {
  const ms = GEO.zips.filter((z) => z.r && R(z, range)[1] > 0).map((z) => metricsFor(z, range));
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const sumN = ms.reduce((s, m) => s + m.n, 0),
    sumP = ms.reduce((s, m) => s + m.p, 0),
    sumV = ms.reduce((s, m) => s + m.v, 0);
  const withStages = ms.filter((m) => m.stages);
  const vs = ms.map((m) => m.v).sort((a, b) => a - b);
  return {
    leads: mean(ms.map((m) => m.L)),
    cr: sumP ? ms.reduce((t, m) => t + m.signed, 0) / sumP : 0,
    signedRate: sumP ? ms.reduce((t, m) => t + m.signed, 0) / sumP : 0,
    deal: sumN ? sumV / sumN : 0,
    v: mean(ms.map((m) => m.v)),
    vMedian: vs.length ? vs[Math.floor(vs.length / 2)] : 0,
    n: mean(ms.map((m) => m.n)),
    cancel: mean(ms.map((m) => m.cancel)),
    median: mean(withStages.map((m) => m.median)),
    stages: STAGES.map((_, i) => mean(withStages.map((m) => m.stages[i]))),
    installs: mean(withStages.map((m) => m.installs)),
    lo: mean(withStages.map((m) => m.lo)),
    hi: mean(withStages.map((m) => m.hi)),
    net: mean(ms.map((m) => m.net)),
    netMedian: (() => {
      const s = ms.map((m) => m.net).sort((x, y) => x - y);
      return s.length ? s[Math.floor(s.length / 2)] : 0;
    })(),
    margin: sumV ? ms.reduce((s, m) => s + m.net, 0) / sumV : 0,
    netPerJob: sumN ? ms.reduce((s, m) => s + m.net, 0) / sumN : 0,
  };
}
// The shared parts of a zip's insights page (header, location, funnel, stage days).
function baseDetail(zip, range) {
  const z = GEO.zips.find((x) => x.zip === zip);
  const m = metricsFor(z, range);
  const a = companyAvg(range);
  const pct = (x) => Math.round(x * 100) + '%';
  const days = (d) => Math.round(d) + (Math.round(d) === 1 ? ' day' : ' days');
  const status =
    m.n === 0
      ? 'none'
      : m.v >= a.vMedian * 1.2
        ? 'above'
        : m.v <= a.vMedian * 0.8
          ? 'below'
          : 'about';
  const f = [];
  f.push({
    rel: a.leads ? (m.L - a.leads) / a.leads : 0,
    up: ['More leads than most zip codes'],
    down: ['Fewer leads coming in'],
    detail:
      m.L +
      (m.L === 1 ? ' lead' : ' leads') +
      ' vs ' +
      Math.round(a.leads) +
      ' for an average zip code',
  });
  if (m.p > 0)
    f.push({
      rel: a.cr ? (m.cr - a.cr) / a.cr : 0,
      up: ['Closes more of its proposals'],
      down: [m.n === 0 ? 'Proposals aren’t closing' : 'Closes fewer of its proposals'],
      detail:
        m.n === 0
          ? m.p +
            (m.p === 1 ? ' proposal' : ' proposals') +
            ' sent, none signed, vs a ' +
            pct(a.cr) +
            ' close rate across your zip codes'
          : pct(m.cr) + ' close rate vs ' + pct(a.cr) + ' across your zip codes',
    });
  if (m.n > 0)
    f.push({
      rel: a.deal ? (m.v / m.n - a.deal) / a.deal : 0,
      up: ['Bigger jobs'],
      down: ['Smaller jobs'],
      detail: money(m.v / m.n) + ' average gross per job vs ' + money(a.deal),
    });
  if (m.stages)
    f.push({
      rel: a.stages[1] ? (a.stages[1] - m.stages[1]) / a.stages[1] : 0,
      up: ['Permits clear faster in ' + z.city],
      down: ['Permits take longer in ' + z.city],
      detail: days(m.stages[1]) + ' in permitting vs ' + days(a.stages[1]) + ' on average',
    });
  if (m.n > 0)
    f.push({
      rel: (a.cancel - m.cancel) / Math.max(a.cancel, 1),
      up: ['Fewer cancellations'],
      down: ['More cancellations'],
      detail: m.cancel + '% of signed jobs cancelled vs ' + Math.round(a.cancel) + '% on average',
    });
  if (m.installs > 0 && a.median)
    f.push({
      rel: (a.median - m.median) / a.median,
      up: ['Installs finish sooner'],
      down: ['Installs take longer'],
      detail:
        days(m.median) +
        ' from proposal signed to install complete vs ' +
        days(a.median) +
        ' on average',
    });
  if (m.p === 0)
    f.push({
      rel: -1,
      up: [''],
      down: [m.L === 0 ? 'No leads in this date range' : 'No proposals sent yet'],
      detail:
        m.L === 0
          ? 'Nobody in ' + zip + ' asked for a quote in this date range'
          : m.L + (m.L === 1 ? ' lead' : ' leads') + ' came in, but none has had a proposal yet',
    });
  // Every factor that differs from average by 15% or more is shown, good and bad, so the card agrees with the stat cards.
  const toItem = (x) => {
    const isUp = x.rel >= 0;
    return {
      title: isUp ? x.up[0] : x.down[0],
      detail: x.detail,
      icon: isUp ? 'trend-up' : 'trend-down',
      color: isUp ? 'var(--status-success-text)' : 'var(--status-danger-text)',
      bg: isUp ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
    };
  };
  const good = f
    .filter((x) => x.rel >= 0.15)
    .sort((x, y) => y.rel - x.rel)
    .slice(0, 3)
    .map(toItem);
  const bad = f
    .filter((x) => x.rel <= -0.15)
    .sort((x, y) => x.rel - y.rel)
    .slice(0, 3)
    .map(toItem);
  const helping = { label: 'What’s helping', items: good };
  const holding = { label: 'What’s holding it back', items: bad };
  let groups = (
    status === 'below' || status === 'none' ? [holding, helping] : [helping, holding]
  ).filter((g) => g.items.length);
  if (!groups.length)
    groups = [
      {
        label: 'Nothing stands out',
        items: [
          {
            title: 'In line with your other zip codes',
            detail: 'No single factor differs much from the average zip code for these dates.',
            icon: 'minus',
            color: 'var(--status-neutral-text)',
            bg: 'var(--status-neutral-bg)',
          },
        ],
      },
    ];
  const mixed = good.length > 0 && bad.length > 0;
  const STATUS = {
    above: {
      label: 'Above average',
      tone: 'brand',
      headline: mixed
        ? 'What’s working in ' + zip + ', and what isn’t'
        : 'Why ' + zip + ' is doing well',
    },
    about: {
      label: 'About average',
      tone: 'neutral',
      headline: mixed ? 'What’s working in ' + zip + ', and what isn’t' : 'What’s shaping ' + zip,
    },
    below: {
      label: 'Below average',
      tone: 'warning',
      headline: mixed
        ? 'What’s working in ' + zip + ', and what isn’t'
        : 'Why ' + zip + ' is lagging',
    },
    none: { label: 'No sales', tone: 'warning', headline: 'Why there are no sales in ' + zip },
  }[status];
  const sign = (x, unit) => (x === 0 ? 'Same as avg' : (x > 0 ? '+' : '−') + Math.abs(x) + unit);
  const stats = [
    {
      label: 'Gross amount',
      value: money(m.v),
      delta: m.n ? sign(Math.round((m.v / a.v - 1) * 100), '% vs avg') : 'No sales',
      dir: m.v >= a.v ? 'up' : 'down',
    },
    {
      label: 'Jobs',
      value: String(m.n),
      delta: sign(Math.round((m.n - a.n) * 10) / 10, ' vs avg'),
      dir: m.n >= a.n ? 'up' : 'down',
    },
    {
      label: 'Close rate',
      value: m.p ? pct(m.cr) : 'None',
      delta: m.p ? sign(Math.round((m.cr - a.cr) * 100), ' pts vs avg') : 'No proposals',
      dir: m.cr >= a.cr ? 'up' : 'down',
    },
    {
      label: 'Proposal to install',
      value: m.installs ? days(m.median) : 'None',
      delta: m.installs
        ? sign(
            Math.round(m.median - a.median),
            Math.abs(Math.round(m.median - a.median)) === 1 ? ' day vs avg' : ' days vs avg',
          )
        : 'No installs',
      dir: m.installs && m.median <= a.median ? 'up' : 'down',
    },
  ];
  // Locator: the zip's full, uncropped shape and its neighbours (GEO.loc is not clipped to the heatmap's view).
  const L = GEO.loc.find((x) => x.zip === zip) || z;
  const b = L.b,
    w = b[2] - b[0],
    h = b[3] - b[1],
    pad = Math.max(w, h) * 0.6 + 8;
  const E = GEO.locExtent;
  const box = [
    Math.max(E[0], b[0] - pad),
    Math.max(E[1], b[1] - pad),
    Math.min(E[2], b[2] + pad),
    Math.min(E[3], b[3] + pad),
  ];
  const near = GEO.loc
    .filter(
      (x) =>
        x.zip !== zip &&
        x.b[2] >= box[0] &&
        x.b[0] <= box[2] &&
        x.b[3] >= box[1] &&
        x.b[1] <= box[3],
    )
    .map((x) => ({ d: x.d }));
  return {
    zip,
    city: z.city,
    county: z.county || '',
    jobLabel: JOB === 'all' ? '' : JOB_LABEL[JOB],
    rangeLabel: RANGE_LABEL[range],
    dates: dateRange(range),
    status: STATUS,
    groups,
    stats,
    hasFunnel: m.L > 0,
    funnel: [
      { label: 'Leads', value: m.L },
      { label: 'Proposals sent', value: m.p },
      { label: 'Signed', value: m.signed },
      { label: 'Not cancelled', value: m.n },
      { label: 'Installed', value: m.installs },
    ],
    hasStages: !!m.stages,
    stageData: m.stages
      ? STAGES.map((s, i) => ({ label: s, zip: m.stages[i], avg: Math.round(a.stages[i]) }))
      : [],
    stageTable: {
      columns: [
        { key: 'label', label: 'Stage' },
        { key: 'zip', label: zip, align: 'right' },
        { key: 'avg', label: 'Average zip code', align: 'right' },
      ],
      rows: m.stages
        ? STAGES.map((s, i) => ({ label: s, zip: days(m.stages[i]), avg: days(a.stages[i]) }))
        : [],
    },
    funnelTable: {
      columns: [
        { key: 'label', label: 'Stage' },
        { key: 'value', label: 'Count', align: 'right' },
      ],
      rows: [
        { label: 'Leads', value: m.L },
        { label: 'Proposals sent', value: m.p },
        { label: 'Signed', value: m.signed },
        { label: 'Not cancelled', value: m.n },
        { label: 'Installed', value: m.installs },
      ],
    },
    locatorBox: box.map((x, i) => Math.round(i < 2 ? x : x - box[i - 2])).join(' '),
    locatorAspect: Math.round(box[2] - box[0]) + ' / ' + Math.round(box[3] - box[1]),
    zipD: L.d,
    near,
  };
}
// ---- Insights for each view: Gross revenue, Net profit, Proposal to install ----
const VIEW_LABEL = {
  revenue: 'Gross revenue',
  net: 'Net profit',
  install: 'Proposal to install',
  mkt: 'Marketing',
};
function daysText(d) {
  const r = Math.round(d);
  return r + (r === 1 ? ' day' : ' days');
}
function pctText(x) {
  return Math.round(x * 100) + '%';
}
function signed(x, unit) {
  return x === 0 ? 'Same as avg' : (x > 0 ? '+' : '−') + Math.abs(x) + unit;
}
// Every factor 15% or more off average is shown, good and bad, so the card agrees with the stat cards.
function reasons(f, badFirst, emptyDetail, cap) {
  cap = cap || 3;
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
    .sort((x, y) => y.rel - x.rel)
    .slice(0, cap)
    .map(item);
  const bad = f
    .filter((x) => x.rel <= -0.15)
    .sort((x, y) => x.rel - y.rel)
    .slice(0, cap)
    .map(item);
  const helping = { label: 'What’s helping', items: good };
  const holding = { label: 'What’s holding it back', items: bad };
  let groups = (badFirst ? [holding, helping] : [helping, holding]).filter((g) => g.items.length);
  if (!groups.length)
    groups = [
      {
        label: 'Nothing stands out',
        items: [
          {
            title: 'In line with your other zip codes',
            detail: emptyDetail,
            icon: 'minus',
            color: 'var(--status-neutral-text)',
            bg: 'var(--status-neutral-bg)',
          },
        ],
      },
    ];
  return { groups, mixed: good.length > 0 && bad.length > 0 };
}
// This zip against the average zip code, one bar pair per job type. Always all four types.
function byJobType(z, fn) {
  const keep = JOB;
  const rows = JOB_KEYS.map((k) => {
    JOB = k;
    const zv = z.r ? fn(z) : null;
    const vals = GEO.zips
      .filter((x) => x.r)
      .map(fn)
      .filter((v) => v != null);
    return {
      label: JOB_LABEL[k],
      zip: zv,
      avg: vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0,
    };
  });
  JOB = keep;
  return rows;
}
// Money charts keep a job type the zip doesn't do ($0 is true there); margin and day charts drop it, since a 0% or 0-day bar would be misleading.
function barChart(title, subtitle, zip, rows, fmt, round, firstCol, emptyText) {
  const keep =
    fmt === 'money'
      ? rows.filter((r) => r.zip != null || r.avg > 0)
      : fmt === 'x'
        ? rows.filter((r) => r.avg > 0)
        : rows.filter((r) => r.zip != null);
  const data = keep.map((r) => ({
    label: r.label,
    zip: round(r.zip == null ? 0 : r.zip),
    avg: round(r.avg),
  }));
  const show = {
    money: (v) => money(v),
    pct: (v) => v + '%',
    days: (v) => daysText(v),
    x: (v) => xFmt(v),
  }[fmt];
  return {
    kind: 'bar',
    title,
    subtitle,
    fmt,
    data,
    has: data.some((r) => r.zip > 0),
    emptyText,
    series: [
      { key: 'zip', label: zip },
      { key: 'avg', label: 'Average zip code' },
    ],
    table: {
      columns: [
        { key: 'label', label: firstCol },
        { key: 'zip', label: zip, align: 'right' },
        { key: 'avg', label: 'Average zip code', align: 'right' },
      ],
      rows: data.map((r) => ({ label: r.label, zip: show(r.zip), avg: show(r.avg) })),
    },
  };
}
// ---- Costs (mock) ----
// A zip's costs (gross − net profit) split into five categories. Permit fees are set per city
// (every zip in a city shares them), and Riverside County's run a little lower. The five always add up to gross − net.
const COST_KEYS = ['materials', 'labor', 'permits', 'commission', 'other'];
const COST_SHORT = {
  materials: 'Materials',
  labor: 'Labor',
  permits: 'Permits',
  commission: 'Commission',
  other: 'Other fees',
};
const COST_WORD = {
  materials: 'materials',
  labor: 'labor',
  permits: 'permits',
  commission: 'sales commission',
  other: 'financing and other fees',
};
const COST_BASE = { materials: 0.45, labor: 0.25, permits: 0.06, commission: 0.12, other: 0.12 };
// A permit is a flat fee per job set by the city, not a share of the job, so every zip in a city pays the same.
function permitFee(z) {
  return (
    Math.round(
      ((600 + rnd(z.city, 'pf') * 800) * (z.county === 'Riverside County' ? 0.9 : 1)) / 10,
    ) * 10
  );
}
function costsFor(z, m) {
  if (!m.n || !m.v) return null;
  const total = (1 - m.margin) * m.v;
  const permits = Math.min(permitFee(z) * m.n, total * 0.3);
  const f = {
    materials: 0.85 + rnd(z.zip, 'cm') * 0.3,
    labor: 0.8 + rnd(z.zip, 'cl') * 0.4,
    commission: 0.85 + rnd(z.zip, 'cc') * 0.3,
    other: 0.7 + rnd(z.zip, 'co') * 0.6,
  };
  const rest = COST_KEYS.filter((k) => k !== 'permits');
  const w = {};
  let s = 0;
  rest.forEach((k) => {
    w[k] = COST_BASE[k] * f[k];
    s += w[k];
  });
  const amount = { permits };
  rest.forEach((k) => {
    amount[k] = ((total - permits) * w[k]) / s;
  });
  const share = {},
    perJob = {};
  COST_KEYS.forEach((k) => {
    share[k] = amount[k] / m.v;
    perJob[k] = amount[k] / m.n;
  });
  return { share, perJob };
}
function avgCosts(range) {
  const cs = GEO.zips
    .filter((z) => z.r && R(z, range)[1] > 0)
    .map((z) => costsFor(z, metricsFor(z, range)))
    .filter(Boolean);
  const mean = (fn) => (cs.length ? cs.reduce((t, c) => t + fn(c), 0) / cs.length : 0);
  const share = {},
    perJob = {};
  COST_KEYS.forEach((k) => {
    share[k] = mean((c) => c.share[k]);
    perJob[k] = mean((c) => c.perJob[k]);
  });
  return { share, perJob };
}
// ---- Marketing (mock) ----
// SubHub's Lead source and Lead sub source fields on each lead, joined to marketing spend. Each zip's leads are split across
// sources, sales follow each source's close rate, and spend is leads × a cost per lead per source (varied per zip).
// Return on marketing = gross amount from those sales ÷ marketing spend.
const SOURCES = [
  {
    key: 'door',
    label: 'Door knocking',
    subs: ['Canvassing team 1', 'Canvassing team 2'],
    cpl: 125,
    close: 1.0,
    w: 0.22,
  },
  {
    key: 'google',
    label: 'Google',
    subs: ['Search ads', 'Local Services ads'],
    cpl: 300,
    close: 0.85,
    w: 0.2,
  },
  {
    key: 'meta',
    label: 'Facebook & Instagram',
    subs: ['Lead forms', 'Retargeting'],
    cpl: 185,
    close: 0.55,
    w: 0.22,
  },
  {
    key: 'referral',
    label: 'Referral',
    subs: ['Customer referral', 'Partner referral'],
    cpl: 85,
    close: 1.9,
    w: 0.12,
  },
  {
    key: 'events',
    label: 'Home shows & events',
    subs: ['Home & garden show', 'Costco roadshow'],
    cpl: 365,
    close: 1.15,
    w: 0.1,
  },
  {
    key: 'web',
    label: 'Website & organic',
    subs: ['Organic search', 'Direct & other'],
    cpl: 40,
    close: 1.2,
    w: 0.14,
  },
];
// Largest-remainder split of a whole number by weights.
function lrSplit(total, weights, salt) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const out = weights.map((w) => Math.floor((total * w) / sum));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = weights
    .map((w, i) => [i, (total * w) / sum - out[i] + rnd(salt, i) * 1e-6])
    .sort((a, b) => b[1] - a[1]);
  for (let k = 0; k < left; k++) out[order[k % order.length][0]]++;
  return out;
}
function mkFor(z, range) {
  if (!MK_ZIP(z)) return null;
  const m = metricsFor(z, range);
  if (!m.L) return null;
  const leads = lrSplit(
    m.L,
    SOURCES.map((s) => s.w * (0.5 + rnd(z.zip, 'ms' + s.key))),
    z.zip + range + 'L',
  );
  const sales = m.n
    ? lrSplit(
        m.n,
        SOURCES.map((s, i) => leads[i] * s.close * (0.6 + rnd(z.zip, 'mc' + s.key) * 0.8)),
        z.zip + range + 'S',
      )
    : SOURCES.map(() => 0);
  const deal = m.n ? m.v / m.n : 0;
  const src = SOURCES.map((s, i) => {
    const spend = Math.round(leads[i] * s.cpl * (0.75 + rnd(z.zip, 'mp' + s.key) * 0.5));
    const a = 0.4 + rnd(z.zip, 'sub' + s.key) * 0.3;
    const sl = lrSplit(leads[i], [a, 1 - a], z.zip + s.key + 'l'),
      ss = lrSplit(
        sales[i],
        [a * (0.8 + rnd(z.zip, 'sc' + s.key) * 0.4), 1 - a],
        z.zip + s.key + 's',
      );
    return {
      key: s.key,
      label: s.label,
      leads: leads[i],
      sales: sales[i],
      spend,
      revenue: sales[i] * deal,
      subs: s.subs.map((label, j) => ({
        label,
        leads: sl[j],
        sales: ss[j],
        spend: Math.round(spend * (j ? 1 - a : a)),
        revenue: ss[j] * deal,
      })),
    };
  });
  const spend = src.reduce((t, x) => t + x.spend, 0);
  return {
    leads: m.L,
    sales: m.n,
    spend,
    revenue: m.v,
    roas: spend ? m.v / spend : 0,
    cps: m.n ? spend / m.n : 0,
    cpl: m.L ? spend / m.L : 0,
    src,
  };
}
const xFmt = (v) => (v >= 10 ? Math.round(v) : +v.toFixed(1)) + '×';
// Totals per lead source (and sub source) over a set of zips.
function mkTotals(zs, range) {
  const t = SOURCES.map((s) => ({
    key: s.key,
    label: s.label,
    leads: 0,
    sales: 0,
    spend: 0,
    revenue: 0,
    subs: s.subs.map((label) => ({ label, leads: 0, sales: 0, spend: 0, revenue: 0 })),
  }));
  zs.forEach((z) => {
    const mk = mkFor(z, range);
    if (!mk) return;
    mk.src.forEach((x, i) => {
      ['leads', 'sales', 'spend', 'revenue'].forEach((k) => {
        t[i][k] += x[k];
        x.subs.forEach((u, j) => {
          t[i].subs[j][k] += u[k];
        });
      });
    });
  });
  return t;
}
const MK_ZIP = (z) => !!z.r || z.county === 'Orange County' || z.county === 'Riverside County';
function buildDetail(zip, range, view) {
  const base = baseDetail(zip, range);
  const z = GEO.zips.find((x) => x.zip === zip);
  const m = metricsFor(z, range);
  const a = companyAvg(range);
  const rangeSub = [base.jobLabel, base.rangeLabel, base.dates].filter(Boolean).join(' · ');
  const allTypes = 'All job types';
  const views = {};

  // Gross revenue: is the sales engine working here?
  {
    const f = [];
    f.push({
      rel: a.leads ? (m.L - a.leads) / a.leads : 0,
      up: 'More leads than most zip codes',
      down: 'Fewer leads coming in',
      detail:
        m.L +
        (m.L === 1 ? ' lead' : ' leads') +
        ' vs ' +
        Math.round(a.leads) +
        ' for an average zip code',
    });
    if (m.p > 0)
      f.push({
        rel: a.cr ? (m.cr - a.cr) / a.cr : 0,
        up: 'Closes more of its proposals',
        down: m.n === 0 ? 'Proposals aren’t closing' : 'Closes fewer of its proposals',
        detail:
          m.n === 0
            ? m.p +
              (m.p === 1 ? ' proposal' : ' proposals') +
              ' sent, none signed, vs a ' +
              pctText(a.cr) +
              ' close rate across your zip codes'
            : pctText(m.cr) + ' close rate vs ' + pctText(a.cr) + ' across your zip codes',
      });
    if (m.n > 0)
      f.push({
        rel: a.deal ? (m.v / m.n - a.deal) / a.deal : 0,
        up: 'Bigger jobs',
        down: 'Smaller jobs',
        detail: money(m.v / m.n) + ' average gross per job vs ' + money(a.deal),
      });
    if (m.n > 0)
      f.push({
        rel: (a.cancel - m.cancel) / Math.max(a.cancel, 1),
        up: 'Fewer cancellations',
        down: 'More cancellations',
        detail: m.cancel + '% of signed jobs cancelled vs ' + Math.round(a.cancel) + '% on average',
      });
    if (m.p === 0)
      f.push({
        rel: -1,
        up: '',
        down: m.L === 0 ? 'No leads in this date range' : 'No proposals sent yet',
        detail:
          m.L === 0
            ? 'Nobody in ' + zip + ' asked for a quote in this date range'
            : m.L + (m.L === 1 ? ' lead' : ' leads') + ' came in, but none has had a proposal yet',
      });
    const status =
      m.n === 0
        ? 'none'
        : m.v >= a.vMedian * 1.2
          ? 'above'
          : m.v <= a.vMedian * 0.8
            ? 'below'
            : 'about';
    const r = reasons(
      f,
      status === 'below' || status === 'none',
      'No sales factor differs much from the average zip code for these dates.',
    );
    const mixed = 'What’s working in ' + zip + ', and what isn’t';
    views.revenue = {
      status: {
        above: {
          label: 'Above average',
          tone: 'brand',
          headline: r.mixed ? mixed : 'Why ' + zip + ' is doing well',
        },
        about: {
          label: 'About average',
          tone: 'neutral',
          headline: r.mixed ? mixed : 'What’s shaping ' + zip,
        },
        below: {
          label: 'Below average',
          tone: 'warning',
          headline: r.mixed ? mixed : 'Why ' + zip + ' is lagging',
        },
        none: { label: 'No sales', tone: 'warning', headline: 'Why there are no sales in ' + zip },
      }[status],
      groups: r.groups,
      stats: [
        {
          label: 'Gross amount',
          value: money(m.v),
          delta: m.n ? signed(Math.round((m.v / a.v - 1) * 100), '% vs avg') : 'No sales',
          dir: m.v >= a.v ? 'up' : 'down',
        },
        {
          label: 'Jobs',
          value: String(m.n),
          delta: signed(Math.round((m.n - a.n) * 10) / 10, ' vs avg'),
          dir: m.n >= a.n ? 'up' : 'down',
        },
        {
          label: 'Close rate',
          value: m.p ? pctText(m.cr) : 'None',
          delta: m.p ? signed(Math.round((m.cr - a.cr) * 100), ' pts vs avg') : 'No proposals',
          dir: m.cr >= a.cr ? 'up' : 'down',
        },
        {
          label: 'Avg per job',
          value: m.n ? money(m.v / m.n) : 'None',
          delta: m.n ? signed(Math.round((m.v / m.n / a.deal - 1) * 100), '% vs avg') : 'No sales',
          dir: m.n && m.v / m.n >= a.deal ? 'up' : 'down',
        },
      ],
      charts: [
        {
          kind: 'funnel',
          title: 'Sales funnel',
          subtitle: rangeSub,
          data: base.funnel,
          has: base.hasFunnel,
          table: base.funnelTable,
          emptyText: 'No leads in this date range.',
        },
        barChart(
          'Gross amount by job type',
          allTypes,
          zip,
          byJobType(z, (x) => {
            const v = R(x, range);
            return v[1] ? v[0] : null;
          }),
          'money',
          (v) => Math.round(v / 10) * 10,
          'Job type',
          'No sales in this date range.',
        ),
      ],
    };
  }

  // Net profit: how much of that revenue does the company keep?
  {
    const f = [];
    // Costs are the why behind margin. Permits are a fee, so compared in $ per job;
    // the rest scale with job size, so compared as a share of revenue (a bigger job isn't "more expensive").
    const zc = costsFor(z, m),
      ac = avgCosts(range);
    const COST_TEXT = {
      materials: ['Materials cost less here', 'Materials cost more here'],
      labor: ['Labor costs less here', 'Labor costs more here'],
      permits: ['Permits are cheaper in ' + z.city, 'Permits cost more in ' + z.city],
      commission: ['Lower sales commissions', 'Higher sales commissions'],
      other: ['Lower financing and other fees', 'Higher financing and other fees'],
    };
    if (zc)
      COST_KEYS.forEach((k) => {
        if (k === 'permits')
          f.push({
            rel: ac.perJob.permits
              ? (ac.perJob.permits - zc.perJob.permits) / ac.perJob.permits
              : 0,
            up: COST_TEXT[k][0],
            down: COST_TEXT[k][1],
            detail:
              money(zc.perJob.permits) +
              ' in permit fees per job vs ' +
              money(ac.perJob.permits) +
              ' on average',
          });
        // A share needs 2+ points of difference too, so "10% vs 9%" on a small cost isn't flagged.
        else
          f.push({
            rel:
              ac.share[k] && Math.abs(ac.share[k] - zc.share[k]) >= 0.02
                ? (ac.share[k] - zc.share[k]) / ac.share[k]
                : 0,
            up: COST_TEXT[k][0],
            down: COST_TEXT[k][1],
            detail:
              pctText(zc.share[k]) +
              ' of revenue goes to ' +
              COST_WORD[k] +
              ' vs ' +
              pctText(ac.share[k]) +
              ' on average',
          });
      });
    f.push({
      rel: a.v ? (m.v - a.v) / a.v : 0,
      up: 'More revenue to profit from',
      down: 'Less revenue coming in',
      detail: money(m.v) + ' gross vs ' + money(a.v) + ' for an average zip code',
    });
    if (m.n > 0)
      f.push({
        rel: (a.cancel - m.cancel) / Math.max(a.cancel, 1),
        up: 'Fewer cancellations',
        down: 'More cancellations',
        detail: m.cancel + '% of signed jobs cancelled vs ' + Math.round(a.cancel) + '% on average',
      });
    if (m.n === 0)
      f.push({
        rel: -1,
        up: '',
        down: 'No signed jobs in this date range',
        detail: m.p
          ? m.p + (m.p === 1 ? ' proposal' : ' proposals') + ' sent, none signed yet'
          : 'No proposals have gone out in ' + zip + ' for these dates',
      });
    const status =
      m.n === 0
        ? 'none'
        : m.net >= a.netMedian * 1.2
          ? 'above'
          : m.net <= a.netMedian * 0.8
            ? 'below'
            : 'about';
    const r = reasons(
      f,
      status === 'below' || status === 'none',
      'No cost or revenue factor differs much from the average zip code for these dates.',
      4,
    );
    const mixed = 'What’s helping profit in ' + zip + ', and what isn’t';
    views.net = {
      status: {
        above: {
          label: 'Above average',
          tone: 'brand',
          headline: r.mixed ? mixed : 'Why ' + zip + ' is profitable',
        },
        about: {
          label: 'About average',
          tone: 'neutral',
          headline: r.mixed ? mixed : 'What’s shaping profit in ' + zip,
        },
        below: {
          label: 'Below average',
          tone: 'warning',
          headline: r.mixed ? mixed : 'Why profit is lagging in ' + zip,
        },
        none: { label: 'No profit', tone: 'warning', headline: 'Why there’s no profit in ' + zip },
      }[status],
      groups: r.groups,
      stats: [
        {
          label: 'Net profit',
          value: money(m.net),
          delta: m.n ? signed(Math.round((m.net / a.net - 1) * 100), '% vs avg') : 'No sales',
          dir: m.net >= a.net ? 'up' : 'down',
        },
        {
          label: 'Net margin',
          value: m.n ? pctText(m.margin) : 'None',
          delta: m.n ? signed(Math.round((m.margin - a.margin) * 100), ' pts vs avg') : 'No sales',
          dir: m.margin >= a.margin ? 'up' : 'down',
        },
        {
          label: 'Net per job',
          value: m.n ? money(m.net / m.n) : 'None',
          delta: m.n
            ? signed(Math.round((m.net / m.n / a.netPerJob - 1) * 100), '% vs avg')
            : 'No sales',
          dir: m.n && m.net / m.n >= a.netPerJob ? 'up' : 'down',
        },
        {
          label: 'Permits per job',
          value: zc ? money(zc.perJob.permits) : 'None',
          delta: zc
            ? signed(Math.round((zc.perJob.permits / ac.perJob.permits - 1) * 100), '% vs avg')
            : 'No sales',
          dir: zc && zc.perJob.permits <= ac.perJob.permits ? 'up' : 'down',
        },
      ],
      charts: [
        barChart(
          'Where each dollar goes',
          'Share of gross revenue',
          zip,
          zc
            ? COST_KEYS.map((k) => ({
                label: COST_SHORT[k],
                zip: zc.share[k] * 100,
                avg: ac.share[k] * 100,
              })).concat([{ label: 'Net profit', zip: m.margin * 100, avg: a.margin * 100 }])
            : [],
          'pct',
          (v) => Math.round(v),
          'Cost',
          'No signed jobs in this date range.',
        ),
        barChart(
          'Net profit by job type',
          allTypes,
          zip,
          byJobType(z, (x) => {
            const v = R(x, range);
            return v[1] ? N(x, range)[0] : null;
          }),
          'money',
          (v) => Math.round(v / 10) * 10,
          'Job type',
          'No profit in this date range.',
        ),
      ],
    };
  }

  // Proposal to install: where does the time go?
  {
    const f = [];
    const STAGE_TEXT = [
      ['Designs finish faster', 'Designs take longer'],
      ['Permits clear faster in ' + z.city, 'Permits take longer in ' + z.city],
      ['Utility approvals come through faster', 'Utility approvals take longer'],
      ['Crews finish installs faster', 'Install work takes longer'],
    ];
    if (m.stages)
      STAGES.forEach((s, i) =>
        f.push({
          rel: a.stages[i] ? (a.stages[i] - m.stages[i]) / a.stages[i] : 0,
          up: STAGE_TEXT[i][0],
          down: STAGE_TEXT[i][1],
          detail:
            daysText(m.stages[i]) +
            ' in ' +
            s.toLowerCase() +
            ' vs ' +
            daysText(a.stages[i]) +
            ' on average',
        }),
      );
    if (!m.installs)
      f.push({
        rel: -1,
        up: '',
        down: m.n ? 'Signed jobs not installed yet' : 'No signed jobs to install',
        detail: m.n
          ? m.n +
            (m.n === 1 ? ' signed job' : ' signed jobs') +
            ' in ' +
            zip +
            ', none installed in this date range'
          : 'Nothing in ' + zip + ' has been signed for these dates',
      });
    const status = !m.installs
      ? 'none'
      : m.median <= a.median * 0.9
        ? 'above'
        : m.median >= a.median * 1.1
          ? 'below'
          : 'about';
    const r = reasons(
      f,
      status === 'below' || status === 'none',
      'No stage takes much more or less time than the average zip code.',
    );
    const mixed = 'What’s speeding up ' + zip + ', and what’s slowing it down';
    const lower = (x, y) => (x <= y ? 'up' : 'down');
    views.install = {
      status: {
        above: {
          label: 'Faster than average',
          tone: 'brand',
          headline: r.mixed ? mixed : 'Why installs are fast in ' + zip,
        },
        about: {
          label: 'About average',
          tone: 'neutral',
          headline: r.mixed ? mixed : 'What’s shaping install times in ' + zip,
        },
        below: {
          label: 'Slower than average',
          tone: 'warning',
          headline: r.mixed ? mixed : 'Why installs are slow in ' + zip,
        },
        none: {
          label: 'No installs',
          tone: 'warning',
          headline: 'Why there are no installs in ' + zip,
        },
      }[status],
      groups: r.groups,
      stats: [
        {
          label: 'Median time',
          value: m.installs ? daysText(m.median) : 'None',
          delta: m.installs
            ? signed(
                Math.round(m.median - a.median),
                Math.abs(Math.round(m.median - a.median)) === 1 ? ' day vs avg' : ' days vs avg',
              )
            : 'No installs',
          dir: m.installs ? lower(m.median, a.median) : 'down',
        },
        {
          label: 'Installs',
          value: String(m.installs),
          delta: signed(Math.round((m.installs - a.installs) * 10) / 10, ' vs avg'),
          dir: m.installs >= a.installs ? 'up' : 'down',
        },
        {
          label: 'Fastest',
          value: m.installs ? daysText(m.lo) : 'None',
          delta: m.installs ? signed(Math.round(m.lo - a.lo), ' days vs avg') : 'No installs',
          dir: m.installs ? lower(m.lo, a.lo) : 'down',
        },
        {
          label: 'Slowest',
          value: m.installs ? daysText(m.hi) : 'None',
          delta: m.installs ? signed(Math.round(m.hi - a.hi), ' days vs avg') : 'No installs',
          dir: m.installs ? lower(m.hi, a.hi) : 'down',
        },
      ],
      charts: [
        Object.assign(
          barChart(
            'Days in each stage',
            'Median days, proposal signed to install complete',
            zip,
            m.stages
              ? STAGES.map((s, i) => ({ label: s, zip: m.stages[i], avg: a.stages[i] }))
              : [],
            'days',
            (v) => Math.round(v),
            'Stage',
            'No completed installs in this date range.',
          ),
          { has: !!m.stages },
        ),
        barChart(
          'Median days by job type',
          allTypes,
          zip,
          byJobType(z, (x) => {
            const t = T(x, range);
            return t[1] ? t[0] : null;
          }),
          'days',
          (v) => Math.round(v),
          'Job type',
          'No completed installs in this date range.',
        ),
      ],
    };
  }

  // Marketing: which lead sources and sub sources pay off here, against the company's average for each source.
  {
    const mk = mkFor(z, range);
    const avg = mkTotals(GEO.zips.filter(MK_ZIP), range);
    const roasOf = (x) => (x.spend ? x.revenue / x.spend : 0);
    const zr = GEO.zips
      .filter(MK_ZIP)
      .map((x) => mkFor(x, range))
      .filter((x) => x && x.spend)
      .map((x) => x.roas)
      .sort((a, b) => a - b);
    const medianRoas = zr.length ? zr[Math.floor(zr.length / 2)] : 0;
    const totSpend = avg.reduce((t, x) => t + x.spend, 0),
      totRev = avg.reduce((t, x) => t + x.revenue, 0),
      totSales = avg.reduce((t, x) => t + x.sales, 0),
      totLeads = avg.reduce((t, x) => t + x.leads, 0);
    const zips = zr.length || 1;
    const f = [];
    if (mk)
      mk.src.forEach((x, i) => {
        if (x.leads < 2 || !avg[i].spend) return;
        const ar = roasOf(avg[i]),
          r = roasOf(x);
        const best = x.subs.slice().sort((a, b) => roasOf(b) - roasOf(a))[0];
        f.push({
          rel: ar ? (r - ar) / ar : 0,
          up: x.label + ' pays off here',
          down: x.label + (x.sales ? ' isn’t paying off here' : ' brought no sales here'),
          detail:
            money(x.spend) +
            ' spent · ' +
            x.leads +
            (x.leads === 1 ? ' lead' : ' leads') +
            ' · ' +
            x.sales +
            (x.sales === 1 ? ' sale' : ' sales') +
            ' · ' +
            xFmt(r) +
            ' return vs ' +
            xFmt(ar) +
            ' on average' +
            (x.sales && best.sales ? '. Best sub source: ' + best.label : ''),
        });
      });
    if (mk && totLeads)
      f.push({
        rel: (totSpend / totLeads - mk.cpl) / (totSpend / totLeads),
        up: 'Leads cost less here',
        down: 'Leads cost more here',
        detail: money(mk.cpl) + ' per lead vs ' + money(totSpend / totLeads) + ' on average',
      });
    if (!mk)
      f.push({
        rel: -1,
        up: '',
        down: 'No leads in this date range',
        detail:
          'No marketing reached ' + zip + ' in this date range, or no leads came back from it',
      });
    const status = !mk
      ? 'none'
      : !mk.sales
        ? 'nosales'
        : mk.roas >= medianRoas * 1.2
          ? 'above'
          : mk.roas <= medianRoas * 0.8
            ? 'below'
            : 'about';
    const r = reasons(
      f,
      status === 'below' || status === 'none' || status === 'nosales',
      'No lead source does much better or worse here than on average.',
      4,
    );
    const mixed = 'What’s working in ' + zip + '’s marketing, and what isn’t';
    const srcRows = SOURCES.map((s, i) => ({
      label: s.label,
      zip: mk ? mk.src[i] : null,
      avg: avg[i],
    }));
    views.mkt = {
      status: {
        above: {
          label: 'Above average return',
          tone: 'brand',
          headline: r.mixed ? mixed : 'Why marketing pays off in ' + zip,
        },
        about: {
          label: 'About average return',
          tone: 'neutral',
          headline: r.mixed ? mixed : 'What’s shaping marketing in ' + zip,
        },
        below: {
          label: 'Below average return',
          tone: 'warning',
          headline: r.mixed ? mixed : 'Why marketing is lagging in ' + zip,
        },
        nosales: {
          label: 'Spend, no sales',
          tone: 'warning',
          headline: 'Why marketing hasn’t brought sales in ' + zip,
        },
        none: { label: 'No leads', tone: 'warning', headline: 'Why there are no leads in ' + zip },
      }[status],
      groups: r.groups,
      stats: [
        {
          label: 'Marketing spend',
          value: mk ? money(mk.spend) : '$0',
          delta: mk
            ? signed(Math.round((mk.spend / (totSpend / zips) - 1) * 100), '% vs avg')
            : 'No spend',
          dir: 'up',
        },
        {
          label: 'Return on marketing',
          value: mk && mk.spend ? xFmt(mk.roas) : 'None',
          delta:
            mk && mk.spend ? signed(+(mk.roas - medianRoas).toFixed(1), '× vs avg') : 'No spend',
          dir: mk && mk.roas >= medianRoas ? 'up' : 'down',
        },
        {
          label: 'Cost per sale',
          value: mk && mk.sales ? money(mk.cps) : 'None',
          delta:
            mk && mk.sales
              ? signed(Math.round((mk.cps / (totSpend / totSales) - 1) * 100), '% vs avg')
              : 'No sales',
          dir: mk && mk.sales && mk.cps <= totSpend / totSales ? 'up' : 'down',
        },
        {
          label: 'Leads',
          value: mk ? String(mk.leads) : '0',
          delta: mk ? money(mk.cpl) + ' per lead' : 'No leads',
          dir: mk && mk.cpl <= totSpend / totLeads ? 'up' : 'down',
        },
      ],
      charts: [
        barChart(
          'Return by lead source',
          'Gross amount per $1 of marketing',
          zip,
          srcRows.map((x) => ({
            label: x.label,
            zip: x.zip && x.zip.spend ? roasOf(x.zip) : null,
            avg: roasOf(x.avg),
          })),
          'x',
          (v) => Math.round(v * 10) / 10,
          'Lead source',
          'No marketing spend in this date range.',
        ),
        barChart(
          'Spend by lead source',
          rangeSub + '',
          zip,
          srcRows.map((x) => ({
            label: x.label,
            zip: x.zip ? x.zip.spend : null,
            avg: x.avg.spend / zips,
          })),
          'money',
          (v) => Math.round(v / 10) * 10,
          'Lead source',
          'No marketing spend in this date range.',
        ),
      ],
    };
  }

  return {
    zip,
    city: base.city,
    county: base.county,
    jobLabel: base.jobLabel,
    rangeLabel: base.rangeLabel,
    dates: base.dates,
    locatorBox: base.locatorBox,
    locatorAspect: base.locatorAspect,
    zipD: base.zipD,
    near: base.near,
    view: VIEW_LABEL[view] ? view : 'net',
    views,
  };
}
// States the org has jobs in (Seamless Home works in several). Shown only when the org is multi-state.
const STATE_NAME = { CA: 'California', TX: 'Texas', MI: 'Michigan', NH: 'New Hampshire' };
const STATE_OPTIONS = Object.keys(STATE_NAME).map((k) => ({ value: k, label: STATE_NAME[k] }));
export class HeatmapLogic extends DcLogic {
  state = {
    view: 'net',
    usState: 'CA',
    area: 'all',
    tableView: false,
    hover: null,
    selected: null,
    showAll: false,
  };
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey) {
      this.setState({
        view: 'net',
        usState: 'CA',
        area: 'all',
        tableView: false,
        hover: null,
        selected: null,
        showAll: false,
      });
    } else if (
      prev.range !== this.props.range ||
      prev.jobType !== this.props.jobType ||
      prev.empty !== this.props.empty
    ) {
      this.setState({ hover: null, selected: null, showAll: false });
    }
  }
  // The Angular ChartCard reports which view is showing (the React one didn't, so the prototype watched clicks).
  onViewChange = (v) => this.setState({ tableView: v === 'table' });
  exportCsv = async () => {
    const t = this._csv;
    if (!t) return;
    const esc = (v) => {
      const x = String(v ?? '');
      return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;
    };
    const data = [t.header.map(esc).join(','), ...t.rows.map((r) => r.map(esc).join(','))].join(
      '\n',
    );
    const filename = t.filename;
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  renderVals() {
    const range = this.props.range ?? 'quarter';
    const job = JOB_LABEL[this.props.jobType] ? this.props.jobType : 'all';
    JOB = job;
    const jobTxt = job === 'all' ? '' : JOB_LABEL[job] + ' ';
    const dark = (this.props.theme ?? 'Light') === 'Dark';
    const empty = this.props.empty ?? false;
    const view = this.state.view;
    // State only matters when the org works in more than one state. This prototype has
    // California zip data only; the other states show an honest empty state.
    const multiState = this.props.multiState ?? true;
    const usState = multiState ? this.state.usState : 'CA';
    const offState = usState !== 'CA';
    const area = offState ? 'all' : this.state.area;
    const vb = GEO.regions[area];
    const inArea = (r) => area === 'all' || r.region === area;
    // rev = a money view (Gross revenue or Net profit); isNet picks which money.
    const isNet = view === 'net';
    const rev = view === 'revenue' || isNet;
    const moneyName = isNet ? 'Net profit' : 'Gross amount';
    // Marketing: higher return on marketing is better, like the money views.
    const isMkt = view === 'mkt';
    const hiGood = rev || isMkt;
    // Darker always means the better outcome: more revenue, or a faster install.
    const ramp = isMkt ? TEAL : isNet ? SEQ : rev ? VIOLET : GREEN.slice().reverse();
    const days = (n) => n + (n === 1 ? ' day' : ' days');
    const rows =
      empty || offState
        ? []
        : GEO.zips
            .filter((z) =>
              isMkt
                ? MK_ZIP(z) && !!mkFor(z, range)
                : z.r && (rev ? R(z, range)[1] : T(z, range)[1]) > 0,
            )
            .map((z) => {
              const base = {
                zip: z.zip,
                city: z.city,
                d: z.d,
                region: z.region,
                types: typeCounts(z, range, rev),
                cx: ((z.ax - vb[0]) / vb[2]) * 100,
                cy: ((z.ay - vb[1]) / vb[3]) * 100,
              };
              if (isMkt) {
                const mk = mkFor(z, range);
                return Object.assign(base, { v: mk.roas, n: mk.sales, mk });
              }
              if (isNet) {
                const g = R(z, range)[0],
                  r = N(z, range);
                return Object.assign(base, {
                  v: r[0],
                  n: r[1],
                  gross: g,
                  margin: g ? Math.round((r[0] / g) * 100) : 0,
                });
              }
              if (rev) {
                const r = R(z, range);
                return Object.assign(base, { v: r[0], n: r[1] });
              }
              const t = T(z, range);
              return Object.assign(base, { v: t[0], n: t[1], lo: t[2], hi: t[3] });
            });
    const fmt = isMkt ? xFmt : rev ? money : days;
    const fmtShort = isMkt ? xFmt : rev ? compact : (v) => String(v);
    const asc = rows.slice().sort((a, b) => a.v - b.v);
    const n = asc.length;
    const binOf = {};
    asc.forEach((r, i) => {
      binOf[r.zip] = Math.min(3, Math.floor((i * 4) / Math.max(n, 1)));
    });
    const legend = [];
    for (let b = 0; b < 4; b++) {
      const members = asc.filter((r) => binOf[r.zip] === b);
      if (!members.length) continue;
      const lo = members[0].v,
        hi = members[members.length - 1].v;
      const label = lo === hi ? fmtShort(lo) : fmtShort(lo) + '–' + fmtShort(hi);
      legend.push({ color: ramp[b], label: hiGood ? label : label + ' days' });
    }
    if (hiGood) legend.reverse(); // best outcome first, darkest swatch first: most money / fastest install
    const byZip = {};
    rows.forEach((r) => {
      byZip[r.zip] = r;
    });
    const active = this.state.hover ?? this.state.selected;
    const activeRow = active ? byZip[active] : null;
    const activeGeo = active ? GEO.zips.find((z) => z.zip === active) : null;
    const pos = (z) => ({ cx: ((z.ax - vb[0]) / vb[2]) * 100, cy: ((z.ay - vb[1]) / vb[3]) * 100 });
    const inView = (p) => p.cx >= 0 && p.cx <= 100 && p.cy >= 0 && p.cy <= 100;
    const pick = (zip) => () =>
      this.props.onOpenZip
        ? ((JOB = job), this.props.onOpenZip(buildDetail(zip, range, view)))
        : this.setState((s) => ({ selected: s.selected === zip ? null : zip }));
    const enter = (zip) => () => this.setState({ hover: zip });
    const zf = {};
    GEO.zips.forEach((z) => {
      const has = !!byZip[z.zip];
      zf['z' + z.zip] = {
        fill: has ? ramp[binOf[z.zip]] : NONE,
        enter: enter(z.zip),
        pick: pick(z.zip),
      };
    });
    const areaRows = rows.filter(inArea);
    const desc = areaRows.slice().sort((a, b) => (hiGood ? b.v - a.v : a.v - b.v));
    const max = desc.length ? desc[0].v : 1;
    const total = areaRows.reduce((s, r) => s + r.v, 0);
    const pool = [];
    areaRows.forEach((r) => {
      for (let i = 0; i < r.n; i++) pool.push(r.v);
    });
    pool.sort((a, b) => a - b);
    const median = pool.length ? pool[Math.floor(pool.length / 2)] : 0;
    const shown = this.state.showAll ? desc : desc.slice(0, 5);
    const list = shown.map((r) => {
      const on = active === r.zip;
      return {
        rank: desc.indexOf(r) + 1,
        zip: r.zip,
        city: r.city,
        countLabel: isMkt
          ? compact(r.mk.spend) + ' spend · ' + r.n + (r.n === 1 ? ' sale' : ' sales')
          : r.n + (rev ? (r.n === 1 ? ' job' : ' jobs') : r.n === 1 ? ' install' : ' installs'),
        valueLabel: fmt(r.v),
        share: Math.max(4, Math.round((hiGood ? (max ? r.v / max : 0) : max / r.v) * 100)),
        fill: ramp[binOf[r.zip]],
        bg: on ? 'var(--surface-hover)' : 'transparent',
        border: on ? 'var(--border-brand)' : 'transparent',
        pressed: this.state.selected === r.zip ? 'true' : 'false',
        pick: pick(r.zip),
        enter: enter(r.zip),
        aria: 'Insights for ' + r.zip + ', ' + r.city + ', ' + fmt(r.v),
      };
    });
    let tip = null;
    const p = activeGeo ? pos(activeGeo) : null;
    if (activeGeo && inView(p)) {
      // Top half of the map: open below the zip; bottom half: above it. The tooltip is taller now (job-type mix, marketing rows).
      const below = p.cy < 50;
      tip = {
        left: p.cx,
        top: p.cy,
        transform: below ? 'translate(-50%, 16px)' : 'translate(-50%, calc(-100% - 16px))',
        zip: activeGeo.zip,
        city: activeGeo.city,
      };
      if (activeRow) {
        Object.assign(tip, {
          fill: ramp[binOf[activeRow.zip]],
          hasMix: job === 'all' && !isMkt,
          mix:
            JOB_KEYS.filter((k) => activeRow.types[k])
              .map((k) => JOB_LABEL[k] + ' ' + activeRow.types[k])
              .join(' · ') + (rev ? ' jobs' : ' installs'),
          primaryLabel: isMkt ? 'Return on marketing' : rev ? moneyName : 'Median time',
          primary: fmt(activeRow.v),
          extra: isMkt
            ? [
                { label: 'Spend', value: money(activeRow.mk.spend) },
                { label: 'Leads · sales', value: activeRow.mk.leads + ' · ' + activeRow.mk.sales },
                {
                  label: 'Cost per sale',
                  value: activeRow.mk.sales ? money(activeRow.mk.cps) : 'None',
                },
                {
                  label: 'Top source',
                  value:
                    (
                      activeRow.mk.src
                        .slice()
                        .sort((a, b) => b.sales - a.sales || b.leads - a.leads)[0] || {}
                    ).label || 'None',
                },
              ]
            : isNet
              ? [
                  { label: 'Jobs', value: String(activeRow.n) },
                  { label: 'Net margin', value: activeRow.margin + '%' },
                ]
              : rev
                ? [
                    { label: 'Jobs', value: String(activeRow.n) },
                    { label: 'Avg per job', value: money(activeRow.v / activeRow.n) },
                  ]
                : [
                    { label: 'Installs', value: String(activeRow.n) },
                    {
                      label: 'Fastest–slowest',
                      value:
                        activeRow.lo === activeRow.hi
                          ? days(activeRow.lo)
                          : activeRow.lo + '–' + days(activeRow.hi),
                    },
                  ],
        });
      } else {
        Object.assign(tip, {
          fill: NONE,
          hasMix: false,
          mix: '',
          primaryLabel: isMkt
            ? 'No leads in this range'
            : rev
              ? 'No sales in this range'
              : 'No installs in this range',
          primary: '',
          extra: [],
        });
      }
    }
    const slug = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const today = new Date().toISOString().slice(0, 10);
    this._csv = {
      filename:
        (isMkt
          ? 'marketing'
          : isNet
            ? 'net-profit'
            : rev
              ? 'gross-revenue'
              : 'proposal-to-install') +
        '-by-zip_' +
        (job === 'all' ? '' : job + '_') +
        slug(RANGE_LABEL[range]) +
        (area === 'all'
          ? ''
          : '_' + { orange: 'orange-county', riverside: 'riverside-county' }[area]) +
        '_' +
        today +
        '.csv',
      header: isMkt
        ? [
            'Zip code',
            'City',
            'Marketing spend (USD)',
            'Leads',
            'Sales',
            'Cost per lead (USD)',
            'Cost per sale (USD)',
            'Gross amount (USD)',
            'Return on marketing (x)',
          ].concat(SOURCES.map((x) => x.label + ' spend (USD)'))
        : (isNet
            ? [
                'Zip code',
                'City',
                'Net profit (USD)',
                'Gross amount (USD)',
                'Net margin (%)',
                'Jobs',
              ]
            : rev
              ? ['Zip code', 'City', 'Gross amount (USD)', 'Jobs']
              : ['Zip code', 'City', 'Median days', 'Installs', 'Fastest (days)', 'Slowest (days)']
          ).concat(
            job === 'all' ? JOB_KEYS.map((k) => JOB_LABEL[k] + (rev ? ' jobs' : ' installs')) : [],
          ),
      rows: isMkt
        ? desc.map((r) =>
            [
              r.zip,
              r.city,
              r.mk.spend,
              r.mk.leads,
              r.mk.sales,
              Math.round(r.mk.cpl),
              r.mk.sales ? Math.round(r.mk.cps) : '',
              Math.round(r.mk.revenue),
              +r.mk.roas.toFixed(2),
            ].concat(r.mk.src.map((x) => x.spend)),
          )
        : desc.map((r) =>
            (isNet
              ? [r.zip, r.city, Math.round(r.v), Math.round(r.gross), r.margin, r.n]
              : rev
                ? [r.zip, r.city, Math.round(r.v), r.n]
                : [r.zip, r.city, r.v, r.n, r.lo, r.hi]
            ).concat(job === 'all' ? JOB_KEYS.map((k) => r.types[k]) : []),
          ),
    };
    const exportAction = this.state.tableView && desc.length ? { onClick: this.exportCsv } : null;
    const out = {
      exportAction,
      chevSize: 16,
      canOpen: !!this.props.onOpenZip,
      onViewChange: this.onViewChange,
      themeAttr: dark ? 'dark' : 'light',
      bg: 'transparent',
      view,
      area,
      viewBox: vb.join(' '),
      aspect: vb[2] + ' / ' + vb[3],
      multiState,
      usState,
      // Grid, not wrapping flex: State and County always sit side by side and share the map's width.
      filterCols: multiState ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
      showFilters: !empty,
      stateOptions: STATE_OPTIONS,
      onState: (e) =>
        this.setState({
          usState: e && e.target ? e.target.value : e,
          area: 'all',
          hover: null,
          selected: null,
          showAll: false,
        }),
      areaOptions: offState
        ? [{ value: 'all', label: 'All counties' }]
        : [
            { value: 'all', label: 'All counties' },
            { value: 'orange', label: 'Orange County' },
            { value: 'riverside', label: 'Riverside County' },
          ],
      onArea: (e) =>
        this.setState({
          area: e && e.target ? e.target.value : e,
          hover: null,
          selected: null,
          showAll: false,
        }),
      viewTabs: [
        { value: 'net', label: 'Net profit' },
        { value: 'revenue', label: 'Gross revenue' },
        { value: 'install', label: 'Proposal to install' },
        { value: 'mkt', label: 'Marketing' },
      ],
      onView: (v) =>
        this.setState({
          view: v && v.target ? v.target.value : v,
          hover: null,
          selected: null,
          showAll: false,
        }),
      subtitle:
        (rev ? moneyName + ' · ' : 'Median days, proposal signed to install complete · ') +
        (job === 'all' ? '' : JOB_LABEL[job] + ' · ') +
        RANGE_LABEL[range] +
        ' · ' +
        dateRange(range),
      totalLabel: desc.length === 0 ? 'None' : rev ? money(total) : days(median) + ' median',
      legendTitle: rev ? moneyName : 'Median days',
      noneLabel: rev ? 'No revenue in range' : 'No installs in range',
      mapLabel:
        (rev
          ? 'Map of ' + moneyName.toLowerCase()
          : 'Map of median days from proposal to install') +
        ' by zip code. Exact values are in the ranked list.',
      listTitle: rev ? 'Top zip codes' : 'Fastest zip codes',
      emptyTitle:
        job !== 'all' && !empty
          ? rev
            ? 'No ' + jobTxt + (isNet ? 'profit' : 'revenue') + ' in this range'
            : 'No ' + jobTxt + 'installs in this range'
          : rev
            ? isNet
              ? 'No profit to map yet'
              : 'No revenue to map yet'
            : 'No installs to map yet',
      emptyBody:
        job !== 'all' && !empty
          ? 'Try a longer date range, or switch Job type back to All job types.'
          : isNet
            ? "Once a job has a net amount, its zip code shows up here, shaded by how much profit you've made there."
            : rev
              ? "Once a job has a gross amount, its zip code shows up here, shaded by how much you've earned there."
              : 'Once a job goes from signed proposal to completed install, its zip code shows up here, shaded by how long it took.',
      table: {
        columns: (isNet
          ? [
              { key: 'zip', label: 'Zip code' },
              { key: 'city', label: 'City' },
              { key: 'v', label: 'Net profit', align: 'right' },
              { key: 'gross', label: 'Gross amount', align: 'right' },
              { key: 'margin', label: 'Net margin', align: 'right' },
              { key: 'n', label: 'Jobs', align: 'right' },
            ]
          : rev
            ? [
                { key: 'zip', label: 'Zip code' },
                { key: 'city', label: 'City' },
                { key: 'v', label: 'Gross amount', align: 'right' },
                { key: 'n', label: 'Jobs', align: 'right' },
              ]
            : [
                { key: 'zip', label: 'Zip code' },
                { key: 'city', label: 'City' },
                { key: 'v', label: 'Median days', align: 'right' },
                { key: 'n', label: 'Installs', align: 'right' },
                { key: 'lo', label: 'Fastest', align: 'right' },
                { key: 'hi', label: 'Slowest', align: 'right' },
              ]
        ).concat(
          job === 'all'
            ? JOB_KEYS.map((x) => ({ key: 't_' + x, label: JOB_LABEL[x], align: 'right' }))
            : [],
        ),
        rows: desc.map((r) =>
          Object.assign(
            isNet
              ? {
                  zip: r.zip,
                  city: r.city,
                  v: money(r.v),
                  gross: money(r.gross),
                  margin: r.margin + '%',
                  n: r.n,
                }
              : rev
                ? { zip: r.zip, city: r.city, v: money(r.v), n: r.n }
                : { zip: r.zip, city: r.city, v: r.v, n: r.n, lo: r.lo, hi: r.hi },
            job === 'all' ? Object.fromEntries(JOB_KEYS.map((x) => ['t_' + x, r.types[x]])) : {},
          ),
        ),
      },
      isEmpty: empty || n === 0,
      hasData: !empty && n > 0,
      iconSize: 32,
      zf,
      legend,
      list,
      leave: () => this.setState({ hover: null }),
      activeD: tip ? activeGeo.d : '',
      hasTip: !!tip,
      tip: tip || {},
      canExpand: desc.length > 5,
      expandLabel: this.state.showAll ? 'Show top 5' : 'Show all ' + desc.length,
      expandIcon: this.state.showAll ? 'chevron-up' : 'chevron-down',
      toggleAll: () => this.setState((s) => ({ showAll: !s.showAll })),
      isMkt,
    };
    if (isMkt)
      Object.assign(out, {
        subtitle:
          'Return on marketing, by lead source · ' +
          (job === 'all' ? '' : JOB_LABEL[job] + ' · ') +
          RANGE_LABEL[range] +
          ' · ' +
          dateRange(range),
        totalLabel:
          desc.length === 0
            ? 'None'
            : money(areaRows.reduce((t, r) => t + r.mk.spend, 0)) + ' spend',
        legendTitle: 'Return on marketing',
        noneLabel: 'No leads in range',
        mapLabel:
          'Map of return on marketing by zip code (gross amount per dollar of marketing). Exact values are in the ranked list.',
        listTitle: 'Best return on marketing',
        emptyTitle: 'No marketing data yet',
        emptyBody:
          'Once leads have a Lead source and marketing spend is logged, zip codes show up here, shaded by how much each dollar of marketing brings back.',
        table: {
          columns: [
            { key: 'zip', label: 'Zip code' },
            { key: 'city', label: 'City' },
            { key: 'spend', label: 'Spend', align: 'right' },
            { key: 'leads', label: 'Leads', align: 'right' },
            { key: 'sales', label: 'Sales', align: 'right' },
            { key: 'cpl', label: 'Cost per lead', align: 'right' },
            { key: 'cps', label: 'Cost per sale', align: 'right' },
            { key: 'ret', label: 'Return', align: 'right' },
          ],
          rows: desc.map((r) => ({
            zip: r.zip,
            city: r.city,
            spend: money(r.mk.spend),
            leads: r.mk.leads,
            sales: r.mk.sales,
            cpl: money(r.mk.cpl),
            cps: r.mk.sales ? money(r.mk.cps) : 'None',
            ret: xFmt(r.mk.roas),
          })),
        },
      });
    if (offState)
      Object.assign(out, {
        emptyTitle: 'No ' + STATE_NAME[usState] + ' zip codes yet',
        emptyBody:
          'This prototype only has California zip codes. In the product, your ' +
          STATE_NAME[usState] +
          ' jobs would show here, shaded the same way.',
      });
    return out;
  }
}
