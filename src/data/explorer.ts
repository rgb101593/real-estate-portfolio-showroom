import { propertySnapshotSchema } from "../pipeline/contracts.js";

const assets = [
  {
    id: "northstar",
    name: "Northstar Commons",
    units: 224,
    baseline: 210,
    ar: 31140,
  },
  {
    id: "riverbend",
    name: "Riverbend Place",
    units: 186,
    baseline: 176,
    ar: 24280,
  },
  { id: "harbor", name: "Harbor Point", units: 172, baseline: 162, ar: 42600 },
  {
    id: "parkline",
    name: "Parkline Residences",
    units: 148,
    baseline: 137,
    ar: 36240,
  },
  { id: "summit", name: "Summit Yard", units: 132, baseline: 119, ar: 44500 },
] as const;

export const latestDay = 34;
export const dayLabel = (day: number, year = false) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(year ? { year: "numeric" } : {}),
  }).format(new Date(Date.UTC(2026, 6, 20 + day)));
const iso = (day: number) =>
  new Date(Date.UTC(2026, 6, 20 + day)).toISOString().slice(0, 10);
export const assetOptions = assets.map(({ id, name }) => ({ id, name }));
export type MetricKey =
  "physical" | "future" | "ar" | "exposure" | "net" | "coverage";
export const metricLabels: Record<MetricKey, string> = {
  physical: "Physical occupancy",
  future: "Pre-leased occupancy",
  coverage: "Estimated lease rent coverage",
  ar: "Gross resident A/R",
  exposure: "Forward exposure",
  net: "Net resident movement",
};
export const percent = (ratio: number) => (ratio * 100).toFixed(1) + "%";
export const dollars = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");
export const metricValue = (key: MetricKey, n: number) =>
  key === "physical" || key === "future" || key === "coverage"
    ? percent(n)
    : key === "ar"
      ? dollars(n)
      : key === "net"
        ? signed(n) + Math.abs(n).toString()
        : n + " units";
export const metricDelta = (key: MetricKey, n: number) => {
  const magnitude =
    key === "physical" || key === "future" || key === "coverage"
      ? (Math.abs(n) * 100).toFixed(1) + " pp"
      : key === "ar"
        ? dollars(Math.abs(n))
        : Math.abs(n) + " units";
  return (magnitude.startsWith("0.0") ? "" : signed(n)) + magnitude;
};
const change = (
  asset: (typeof assets)[number],
  day: number,
  index: number,
): number => {
  const baseline =
    asset.baseline +
    Math.floor((day + index * 2) / 6) +
    ((day + index) % 5 === 1 ? 1 : 0);
  // An intentionally fictional, inspectable closing-day exception.
  return asset.id === "harbor" && day === latestDay
    ? change(asset, day - 1, index) - 4
    : baseline;
};
const dataset = Array.from({ length: latestDay + 1 }, (_, day) =>
  assets.map((asset, index) => {
    const occ = change(asset, day, index);
    const net = day ? occ - change(asset, day - 1, index) : 0;
    const routine = (day + index) % 3;
    const ar =
      asset.ar +
      (((day * 7 + index * 3) % 11) - 5) * 430 +
      (asset.id === "harbor" && day === latestDay ? 6100 : 0);
    return propertySnapshotSchema.parse({
      propertyId: asset.id,
      propertyName: asset.name,
      reportingDate: iso(day),
      rentableUnits: asset.units,
      occupiedUnits: occ,
      futureOccupiedUnits: Math.min(
        asset.units,
        occ + (index === 4 ? -2 : 3 - index),
      ),
      grossResidentArCents: ar * 100,
      moveIns: routine + Math.max(0, net),
      moveOuts: routine + Math.max(0, -net),
    });
  }),
);
export function summarize(
  day: number,
  id = "all",
  window = 1,
  selected: readonly string[] = assetOptions.map((a) => a.id),
) {
  const rows = dataset[day]!.filter((row) =>
    id === "all" ? selected.includes(row.propertyId) : row.propertyId === id,
  );
  const total = rows.reduce(
    (s, r) => ({
      units: s.units + r.rentableUnits,
      occupied: s.occupied + r.occupiedUnits,
      futureUnits: s.futureUnits + r.futureOccupiedUnits,
      ar: s.ar + r.grossResidentArCents,
      leaseRent:
        s.leaseRent +
        r.occupiedUnits *
          (137000 + 4700 * assets.findIndex((a) => a.id === r.propertyId)),
      marketRent:
        s.marketRent +
        r.occupiedUnits *
          (145000 + 4900 * assets.findIndex((a) => a.id === r.propertyId)),
    }),
    {
      units: 0,
      occupied: 0,
      futureUnits: 0,
      ar: 0,
      leaseRent: 0,
      marketRent: 0,
    },
  );
  const moves = dataset
    .slice(Math.max(0, day - window + 1), day + 1)
    .flat()
    .filter((row) =>
      id === "all" ? selected.includes(row.propertyId) : row.propertyId === id,
    )
    .reduce((s, r) => ({ ins: s.ins + r.moveIns, outs: s.outs + r.moveOuts }), {
      ins: 0,
      outs: 0,
    });
  return {
    ...total,
    ...moves,
    physical: total.occupied / total.units,
    future: total.futureUnits / total.units,
    coverage: 1 - total.ar / total.leaseRent,
    exposure: total.units - total.futureUnits,
    net: moves.ins - moves.outs,
  };
}
