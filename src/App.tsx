import { useState } from "react";
import {
  assetOptions,
  dayLabel,
  dollars,
  latestDay,
  metricDelta,
  metricLabels,
  metricValue,
  percent,
  summarize,
  type MetricKey,
} from "./data/explorer.js";
import type { Period } from "./domain/types.js";

const metrics = ["physical", "future", "ar", "coverage"] as const;
const chartMetrics = Object.keys(metricLabels) as MetricKey[];
const shortMoney = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n / 100);
const display = (key: MetricKey, value: number) =>
  key === "ar" ? shortMoney(value) : metricValue(key, value);
const direction = (key: MetricKey, change: number) =>
  Math.abs(change) < 1e-8
    ? ""
    : (key === "ar" || key === "exposure" ? change < 0 : change > 0)
      ? "good"
      : "bad";
const titleFor = (id: string) =>
  assetOptions.find((a) => a.id === id)?.name ?? "Selected portfolio";

function TrendChart({
  day,
  id,
  compare,
  keyName,
  range,
  interval,
  selected,
}: {
  day: number;
  id: string;
  compare: string;
  keyName: MetricKey;
  range: number;
  interval: number;
  selected: readonly string[];
}) {
  const first = Math.max(0, day - range + 1);
  const days = Array.from(
    new Set([
      first,
      ...Array.from(
        { length: Math.floor((day - first) / interval) + 1 },
        (_, i) => day - i * interval,
      ),
    ]),
  ).sort((a, b) => a - b);
  const charts = [id, ...(compare ? [compare] : [])].map((s, i) => ({
    id: s,
    color: i ? "#a84b23" : "#115b79",
    values: days.map((d) => summarize(d, s, interval, selected)[keyName]),
  }));
  const values = charts.flatMap((c) => c.values),
    lo = Math.min(...values),
    hi = Math.max(...values),
    pad = (hi - lo) * 0.12 || Math.abs(lo) * 0.1 || 1;
  const x = (i: number) =>
    81 + (day === first ? 243 : ((days[i]! - first) * 483) / (day - first));
  const labels = new Set(
    Array.from({ length: Math.min(days.length, 5) }, (_, slot) =>
      Math.round(
        (slot * (days.length - 1)) / Math.max(1, Math.min(days.length, 5) - 1),
      ),
    ),
  );
  if (days.length > 2 && x(1) - x(0) < 54) labels.delete(1);
  const y = (value: number) =>
    147 - ((value - (lo - pad)) / (hi - lo + 2 * pad)) * 130;
  const ticks = Array.from(
    { length: 4 },
    (_, i) => hi - ((hi - lo) * i) / 3,
  ).filter((v, i, all) => all.indexOf(v) === i);
  return (
    <div className="chart-wrap">
      <div className="plot-legend">
        {charts.map((c) => (
          <span key={c.id} style={{ color: c.color }}>
            ● {titleFor(c.id)}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 600 188"
        role="img"
        aria-label={metricLabels[keyName] + " trend"}
        aria-describedby="chart-summary"
      >
        {ticks.map((t) => (
          <g key={t}>
            <text x="3" y={y(t) + 5}>
              {keyName === "net"
                ? Math.round(t)
                : keyName === "exposure"
                  ? Math.round(t)
                  : display(keyName, t)}
            </text>
            <line className="grid-line" x1="80" x2="568" y1={y(t)} y2={y(t)} />
          </g>
        ))}
        {charts.map((c) => (
          <g key={c.id} style={{ color: c.color }}>
            <polyline
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              points={c.values.map((v, i) => x(i) + "," + y(v)).join(" ")}
            />
            {c.values.map((v, i) => (
              <circle
                key={days[i]}
                cx={x(i)}
                cy={y(v)}
                r={i === days.length - 1 ? 5 : c.values.length > 18 ? 0 : 3}
                fill="currentColor"
              >
                <title>
                  {dayLabel(days[i]!)}: {display(keyName, v)}
                </title>
              </circle>
            ))}
          </g>
        ))}
        {days.map(
          (d, i) =>
            labels.has(i) && (
              <text key={d} x={x(i)} y="177" textAnchor="middle">
                {dayLabel(d)}
              </text>
            ),
        )}
      </svg>
      <p id="chart-summary" className="quiet">
        {charts
          .map(
            (c) => titleFor(c.id) + ": " + display(keyName, c.values.at(-1)!),
          )
          .join(" · ")}
        . Chart scale fits the selected data.
      </p>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const min = Math.min(...values),
    max = Math.max(...values);
  return (
    <svg
      className="sparkline"
      viewBox="0 0 150 23"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={values
          .map(
            (value, index) =>
              (index * 150) / (values.length - 1) +
              "," +
              (max === min ? 11 : 20 - ((value - min) * 17) / (max - min)),
          )
          .join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export const App = () => {
  const [period, setPeriod] = useState<Period>("daily");
  const [day, setDay] = useState(latestDay);
  const [scope, setScope] = useState("all");
  const [compare, setCompare] = useState("");
  const [metric, setMetric] = useState<MetricKey>("physical");
  const [range, setRange] = useState(14);
  const [selected, setSelected] = useState<string[]>(
    assetOptions.map((a) => a.id),
  );
  const [draft, setDraft] = useState(selected);
  const [sort, setSort] = useState<"movement" | "occupancy" | "ar">("movement");
  const interval = period === "daily" ? 1 : 7;
  const prior = Math.max(0, day - interval);
  const current = summarize(day, scope, interval, selected);
  const before = summarize(prior, scope, interval, selected);
  const rows = assetOptions
    .filter((a) => selected.includes(a.id))
    .map((asset) => ({
      asset,
      now: summarize(day, asset.id, interval),
      then: summarize(prior, asset.id, interval),
    }));
  const sorted = [...rows].sort((a, b) =>
    sort === "ar"
      ? b.now.ar - a.now.ar
      : sort === "occupancy"
        ? a.now.physical - b.now.physical
        : Math.abs(b.now.physical - b.then.physical) -
          Math.abs(a.now.physical - a.then.physical),
  );
  const driver = [...rows].sort(
    (a, b) =>
      Math.abs(b.now.occupied - b.then.occupied) -
      Math.abs(a.now.occupied - a.then.occupied),
  )[0]!;
  const scopedRow =
    scope === "all" ? driver : rows.find((r) => r.asset.id === scope)!;
  const netUnits = scopedRow.now.occupied - scopedRow.then.occupied;
  function selectScope(id: string) {
    setScope(id);
    if (id === compare) setCompare("");
  }
  return (
    <main id="top">
      <header className="topbar">
        <a
          className="brand"
          href="#top"
          aria-label="Real Estate Portfolio Intelligence home"
        >
          <span className="mark" aria-hidden="true">
            P
          </span>
          <span>
            <strong>REAL ESTATE</strong>
            <small>PORTFOLIO INTELLIGENCE</small>
          </span>
        </a>
        <nav aria-label="Showcase sections">
          <a href="#dashboard">Dashboard</a>
          <a href="#engineering">Engineering</a>
          <a href="https://github.com/rgb101593/real-estate-portfolio-showroom">
            Source
          </a>
        </nav>
        <span className="demo-pill">Synthetic data</span>
      </header>
      <section
        className="hero"
        id="dashboard"
        aria-labelledby="dashboard-heading"
      >
        <div>
          <p className="eyebrow">
            MULTIFAMILY OPERATING PORTFOLIO · ROBERT BUCCAT
          </p>
          <h1 id="dashboard-heading">
            {period === "daily" ? "Daily overview" : "Weekly overview"}
          </h1>
          <p className="lede">
            Occupancy, leasing position and resident receivables across a
            synthetic multifamily portfolio.
          </p>
        </div>
        <div className="report-context">
          <span>Reporting through</span>
          <strong>{dayLabel(day, true)}</strong>
          <nav className="period-switch" aria-label="Reporting period">
            {(["daily", "weekly"] as const).map((value) => (
              <button
                key={value}
                className={period === value ? "active" : ""}
                aria-pressed={period === value}
                onClick={() => {
                  setPeriod(value);
                  setRange(value === "daily" ? 14 : 35);
                }}
              >
                {value}
              </button>
            ))}
          </nav>
        </div>
      </section>
      <section aria-label="Portfolio controls and operating metrics">
        <div className="controls">
          <label>
            Snapshot
            <select
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
            >
              {Array.from(
                { length: latestDay - 6 },
                (_, i) => latestDay - i,
              ).map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d, true)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Property
            <select value={scope} onChange={(e) => selectScope(e.target.value)}>
              <option value="all">Selected portfolio</option>
              {assetOptions
                .filter((a) => selected.includes(a.id))
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Compare with
            <select
              value={compare}
              onChange={(e) => setCompare(e.target.value)}
            >
              <option value="">No comparison</option>
              {scope !== "all" && (
                <option value="all">Selected portfolio</option>
              )}
              {assetOptions
                .filter((a) => selected.includes(a.id) && a.id !== scope)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <details className="selection">
          <summary>Choose portfolio properties</summary>
          <fieldset>
            <legend>Include in totals</legend>
            {assetOptions.map((a) => (
              <label key={a.id}>
                <input
                  type="checkbox"
                  checked={draft.includes(a.id)}
                  onChange={(e) =>
                    setDraft(
                      e.target.checked
                        ? [...draft, a.id]
                        : draft.filter((id) => id !== a.id),
                    )
                  }
                />
                {a.name}
              </label>
            ))}
          </fieldset>
          <button
            className="apply-button"
            disabled={!draft.length}
            onClick={() => {
              setSelected(draft);
              if (scope !== "all" && !draft.includes(scope)) setScope("all");
              if (compare && compare !== "all" && !draft.includes(compare))
                setCompare("");
            }}
          >
            Apply selection
          </button>
          {!draft.length && (
            <p className="quiet">Select at least one property.</p>
          )}
        </details>
        <p className="quiet" aria-live="polite">
          {dayLabel(day, true)} vs {dayLabel(prior)} · {titleFor(scope)} ·{" "}
          {current.units} units · Viewing {selected.length} of{" "}
          {assetOptions.length} properties
        </p>
        <section
          className="kpi-grid"
          aria-label={period + " portfolio metrics"}
        >
          {metrics.map((key) => (
            <article className="kpi" key={key}>
              <button
                aria-pressed={metric === key}
                onClick={() => setMetric(key)}
              >
                <span>{metricLabels[key]}</span>
                <strong>{display(key, current[key])}</strong>
                <Sparkline
                  values={Array.from(
                    { length: 7 },
                    (_, i) =>
                      summarize(day - 6 + i, scope, interval, selected)[key],
                  )}
                />
                <small className={direction(key, current[key] - before[key])}>
                  {metricDelta(key, current[key] - before[key])} vs{" "}
                  {dayLabel(prior)}
                </small>
              </button>
            </article>
          ))}
        </section>
      </section>
      <section className="position-grid" aria-label="Portfolio position">
        <article className="panel">
          <p className="eyebrow">UNIT COMPOSITION</p>
          <h2>Operating position</h2>
          <p className="position-value">
            <strong>{current.occupied}</strong> occupied of{" "}
            <strong>{current.units}</strong> rentable units
          </p>
          <div
            className="occupancy-bar"
            role="img"
            aria-label={
              current.occupied +
              " occupied units and " +
              (current.units - current.occupied) +
              " unoccupied units"
            }
          >
            <span style={{ width: percent(current.physical) }} />
          </div>
          <dl className="position-list">
            <div>
              <dt>Occupied</dt>
              <dd>{current.occupied}</dd>
            </div>
            <div>
              <dt>Unoccupied</dt>
              <dd>{current.units - current.occupied}</dd>
            </div>
            <div>
              <dt>Move-ins / move-outs</dt>
              <dd>
                {current.ins} / {current.outs}
              </dd>
            </div>
            <div>
              <dt>Forward exposure</dt>
              <dd>{current.exposure} units</dd>
            </div>
          </dl>
        </article>
        <article className="panel">
          <p className="eyebrow">RENT AND BALANCES</p>
          <h2>Financial position</h2>
          <dl className="position-list">
            <div>
              <dt>Market rent</dt>
              <dd>{dollars(current.marketRent)}</dd>
            </div>
            <div>
              <dt>Monthly lease rent</dt>
              <dd>{dollars(current.leaseRent)}</dd>
            </div>
            <div>
              <dt>Gross resident A/R</dt>
              <dd>{dollars(current.ar)}</dd>
            </div>
            <div>
              <dt>Estimated rent coverage</dt>
              <dd>{percent(current.coverage)}</dd>
            </div>
          </dl>
          <p className="quiet">
            Coverage compares synthetic receivables with monthly lease rent. It
            is not a collection rate.
          </p>
        </article>
      </section>
      <section className="panel property-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">OPERATING PORTFOLIO</p>
            <h2>Property performance</h2>
          </div>
          <label className="compact-control">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="movement">Largest occupancy movement</option>
              <option value="occupancy">Lowest occupancy</option>
              <option value="ar">Highest resident A/R</option>
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Property",
                  "Units",
                  "Physical occupancy",
                  "Movement",
                  "Pre-leased occupancy",
                  "Avg. in-place rent",
                  "Gross resident A/R",
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map(({ asset, now, then }) => (
                <tr
                  key={asset.id}
                  className={scope === asset.id ? "selected-row" : ""}
                >
                  <td>
                    <button
                      className="text-button"
                      aria-pressed={scope === asset.id}
                      onClick={() => {
                        selectScope(asset.id);
                        document.getElementById("dashboard")?.scrollIntoView();
                      }}
                    >
                      {asset.name}
                    </button>
                  </td>
                  <td>{now.units}</td>
                  <td>{percent(now.physical)}</td>
                  <td
                    className={direction(
                      "physical",
                      now.physical - then.physical,
                    )}
                  >
                    {metricDelta("physical", now.physical - then.physical)}
                  </td>
                  <td>{percent(now.future)}</td>
                  <td>{dollars(now.leaseRent / now.occupied)}</td>
                  <td>{dollars(now.ar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="content-grid">
        <section className="panel trend-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">HISTORICAL COMPARISON</p>
              <h2>{metricLabels[metric]} trend</h2>
            </div>
            <div className="chart-controls">
              <label className="compact-control">
                Metric
                <select
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as MetricKey)}
                >
                  {chartMetrics.map((key) => (
                    <option key={key} value={key}>
                      {metricLabels[key]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="compact-control">
                History
                <select
                  value={range}
                  onChange={(e) => setRange(Number(e.target.value))}
                >
                  <option value="14">14 days</option>
                  <option value="35">35 days</option>
                </select>
              </label>
            </div>
          </div>

          <TrendChart
            day={day}
            id={scope}
            compare={compare}
            keyName={metric}
            range={range}
            interval={interval}
            selected={selected}
          />
        </section>
        <section className="panel spotlight" aria-live="polite">
          <p className="eyebrow">
            {scope === "all"
              ? "LARGEST OCCUPIED-UNIT MOVE"
              : "PROPERTY DRILLDOWN"}
          </p>
          <h2>{scopedRow.asset.name}</h2>
          <p className="summary">
            {netUnits === 0
              ? "No change in occupied units."
              : netUnits > 0
                ? Math.abs(netUnits) + " more occupied units."
                : Math.abs(netUnits) + " fewer occupied units."}
          </p>
          <dl>
            <div>
              <dt>Physical occupancy</dt>
              <dd>
                {scopedRow.now.occupied} / {scopedRow.now.units} ·{" "}
                {percent(scopedRow.now.physical)}
              </dd>
            </div>
            <div>
              <dt>Move-ins / move-outs</dt>
              <dd>
                {scopedRow.now.ins} / {scopedRow.now.outs}
              </dd>
            </div>
            <div>
              <dt>Forward exposure</dt>
              <dd>{scopedRow.now.exposure} units</dd>
            </div>
            <div>
              <dt>Gross resident A/R</dt>
              <dd>{dollars(scopedRow.now.ar)}</dd>
            </div>
          </dl>
          {scope === "all" && (
            <button
              className="text-button"
              onClick={() => selectScope(scopedRow.asset.id)}
            >
              Focus on {scopedRow.asset.name}
            </button>
          )}
        </section>
      </div>
      <section className="panel property-panel" id="engineering">
        <p className="eyebrow">ENGINEERING NOTES</p>
        <h2>Trace every metric to its inputs.</h2>
        <p className="quiet">
          This showroom validates fictional property snapshots and computes
          portfolio metrics in the browser from unit counts and integer cents.
          Portfolio occupancy uses total occupied units divided by total
          rentable units, not an average of property percentages.
        </p>
      </section>
      <footer className="page-footer">
        <p>Robert Buccat · Standalone engineering showcase</p>
        <p>
          All properties and figures are synthetic. No company code,
          connections, or records.
        </p>
      </footer>
    </main>
  );
};
