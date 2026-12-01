# Real Estate Portfolio Showroom

A working dashboard for multifamily asset management, built by Robert Buccat.
It demonstrates the Daily View I designed for portfolio operators, recreated
with fictional properties and figures for public viewing.

**[Open the showroom](https://rgb101593.github.io/real-estate-portfolio-showroom/)**

## Daily View

![Daily dashboard showing reporting date, operating metrics and KPI sparklines](docs/assets/daily-showroom.jpg)

![Property ledger and occupancy history in the Daily View](docs/assets/history-showroom.jpg)

## What it shows

- Daily reporting date, physical and future occupancy, resident receivables,
  and other operating metrics with trend lines.
- A sortable property ledger, portfolio inclusion controls, and side-by-side
  history comparisons.
- A separate weekly view for movement over a longer interval. This is a
  showroom feature, not a statement about current production navigation.

## How it works

The dashboard validates synthetic snapshots with Zod. The selectors in
`src/data/explorer.ts` sum rentable and occupied units before calculating
portfolio occupancy, keep financial amounts in integer cents, and recalculate
the selected portfolio when properties are excluded. Tests cover property
comparison and recomputation after a selection change.

This is a standalone recreation, not the production application. It includes
no company code, data, credentials, or live integrations. The screenshots show
the synthetic dashboard; they are not production captures.

## Run locally

Requires Node.js 24 or 25 and npm 11 or later.

```sh
npm ci
npm run dev
npm run check
```
