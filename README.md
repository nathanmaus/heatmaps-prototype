# Heatmaps (Angular)

The Director Dashboard's **Heatmaps** page, built in Angular from the Claude Design prototype "Revenue by Zip Heatmap".
It has two cards and two detail pages:

- **Performance by zip code.** A heatmap of zip codes with four views:
  - Net profit (the default)
  - Gross revenue
  - Proposal to install
  - Marketing (lead source and sub source)

  It also has State and County filters, a ranked list, a tooltip, and a Table view with CSV export. Selecting a zip code opens its insights page.
- **New markets.** A zoomable map scoring where to expand:
  - It goes United States, then a state's counties, then a county.
  - It has Best fit, Demand and Ease of entry views, + and − zoom, and drag to pan.
  - Selecting a county opens its market page.
- **Zip code insights.** Explains why one zip code does better or worse than average, with reasons, location, stat cards and charts for each view.
- **County market page.** Shows a county's fit score, reasons, jobs per year by job type, utilities, permit offices, incentives, requirements and the steps before you start.

Everything uses **mock data** (see Data below). The UI, interactions and design system usage are what to build from.

## Run it

```bash
npm install
npm start          # http://localhost:4200
npm run build      # production build in dist/
```

Requires Node 20.19+ (built with Node 22 and Angular 22).

### Pages

| Path | What |
| --- | --- |
| `/` | The Heatmaps page: header filters, both cards, and the insights and market pages they open |
| `/components/heatmap` | Performance by zip code card on its own |
| `/components/new-markets` | New markets card on its own |
| `/examples/zip-insights` | Zip code insights for the example zip, 92867 · Orange |
| `/examples/county-market` | County market page for the example county, San Bernardino County |

### Prototype settings

These are set in the address bar, so the page itself has no prototype controls.

| Setting | Values |
| --- | --- |
| `?theme=dark` | Light (default) or Dark |
| `?data=empty` | Has revenue (default) or "No revenue yet" (empty states) |
| `?states=one` | Org works in multiple states (default, shows the State filter) or one state (hides it) |
| `?reset=1`, then any new value | Reset prototype: date range, job type, both cards' views, filters, lists and maps, and closes an open insights page. Reloading also resets. |

Settings combine, e.g. `/?theme=dark&states=one`.

## Structure

```
src/
  styles.css                 imports the design system styles below
  styles/ds/                 tokens.css, fonts.css, base.css, chart-palette.css (copied from the design system)
  app/
    ds/                      Angular ports of the design system components (see below)
    features/
      heatmap/               Performance by zip code card
      new-markets/           New markets card
      zip-insights/          Zip code insights page
      market-insights/       County market page
        *.component.ts/html/css   the Angular component and its template
        *.logic.ts               the view logic: props + state in, view model out (mock data)
        data/*.json              map shapes and example data
    pages/                   the dashboard page and the stand-alone pages
    shared/                  dc-logic.ts (makes the view logic reactive), prototype settings, types
scripts/
  sync-icons.mjs             copies the icons this app uses from the SubHub Icon Library
  port/dc2ng.py              the one-off tool that turned the prototype templates into Angular templates
```

Components are standalone, use signals (`input()`, `output()`, `computed()`), use `OnPush` change detection and run zoneless.

## Design system

Built on the **SubcontractorHub Design System** (`nathanmaus/subhub-design-system`).

- **Tokens:** `src/styles/ds/` is copied from the design system's `chart-teal-token` branch (PR #1). That branch adds `chart-teal` for the Marketing view; until it merges, that's the only difference from `main`.
  - Don't edit these copies. Change `tokens.json` in the design system and copy them again.
  - Every colour, space, radius, border and type style in this app is a token: no hex values, and no raw colour ramps.
- **Icons:** all from the SubHub Icon Library. `src/app/ds/icon-data.ts` holds only the 16 icons this app uses.
  - To add one, put its name in `scripts/sync-icons.mjs` and run `node scripts/sync-icons.mjs ../subhub-design-system`.
  - Never draw or paste in an icon. If the library doesn't have it, ask Nathan Maus to have it drawn in Figma.
- **Components:** the design system's components are React. `src/app/ds/` holds Angular ports of the ones this page uses:
  - Icon, Button, IconButton, Badge, Tabs, Field, Select, Card, StatCard
  - ChartCard, BarChart, FunnelChart, plus the chart tooltip, legend and table

  Each follows its README and source in the design system and uses only tokens. **Swap them for SubHub's production Angular components** when those exist; the inputs mirror the React props.

### Tab colours

Each view's four map shades are mixed from one chart token. Two are tints toward `surface-card` (35%, 65%), one is the token itself, and one is a shade toward `text-strong` (65%). Both of those flip with the theme, so one ramp works in light and dark.

| View | Token |
| --- | --- |
| Net profit | `chart-seq-1` to `chart-seq-4` |
| Gross revenue | `chart-3` |
| Proposal to install | `status-success-dot` |
| Marketing | `chart-teal` (pending, PR #1) |

### Design system gaps

These should be fixed in the design system, not here.

- **ChartCard** doesn't report which view (Chart or Table) is showing, and the prototype needed it to show Export CSV only in Table view. The Angular port adds a `viewChange` output.
- **ChartCard's** Chart / Table switch has uneven padding. The port uses 4px on all sides: a 44px track with 36px segments.
- **IconButton** has no 44px size to match the 44px field height. The port adds a `field` size for the Refresh button.
- **Chart / Table switch on phone:** the switch is hidden below 768px, where the chart and ranked list carry the read. This is the prototype's choice and should become ChartCard behaviour.

## Data

All numbers are mock data except where noted. Replace each `*.logic.ts` with typed services as it's wired to SubHub's APIs, rather than tightening the mock.

- **Zip code shapes:** real US Census ZCTA outlines (2010), cropped to central and north Orange County plus Corona and Norco (Riverside County).
- **Heatmap numbers:** mock, for a mid-size installer with about 1,560 jobs a year across 80 zip codes.
  - The job mix and cancellation rate follow Seamless Home's (Gandolf): mostly solar and battery, with about 66% of signed proposals cancelled.
  - Marketing spend by lead source is mock. Engineering needs to confirm where spend by lead source lives.
- **New markets:**
  - Utilities, permit offices, SolarAPP+, incentives and requirements come from the Utility Interconnection & MPU Database (Nov 20, 2026). It's deep for California, partial for 8 states, and covers utilities only elsewhere.
  - California home solar and battery installs are real 2025 counts from CPUC DG Stats.
  - Homes come from Census county population.
  - Other jobs-per-year figures are rule-of-thumb estimates.
  - Leads and drive times are mock.
- The full data notes and the reasoning behind each rule are in the prototype's README.

## How this was ported, and what to tighten

- Each template was translated from the prototype by `scripts/port/dc2ng.py`, then adjusted by hand.
- The view logic is the prototype's own, unchanged. `shared/dc-logic.ts` runs it inside Angular: `setState` bumps a signal, and the view model is a `computed`. That kept behaviour identical, but:
  - `*.logic.ts` files are `// @ts-nocheck` and loosely typed on purpose, since they are mock data generators.
  - Templates use inline `style` bindings carried over from the prototype. Move them into component CSS classes as each piece is productised.
- **Bundle size:** the map data (about 1.8 MB of JSON) is bundled into `main.js`. Lazy-load it, or serve it from the API, before shipping.
- **Fonts** load from Google Fonts (`styles/ds/fonts.css`), as in the design system.
