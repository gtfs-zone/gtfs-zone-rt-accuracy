/**
 * Prediction curves: a shift that depends on how far ahead a prediction is,
 * fitted on past errors, tested on later days, and exported for
 * gtfs-zone-rt-delay-estimator to apply. The file format is shared with it.
 *
 * Time ahead runs from when a prediction was made, not from when it is
 * sampled, because that is all the estimator knows when it applies a curve.
 */

import {
  BenchmarkTally,
  type Benchmark,
  type BenchmarkScore,
} from './benchmarks';
import type { Dataset, PredictionTable } from './dataset';
import { actualTime, InEffect, SAMPLE_STEP, SAMPLES } from './samples';
import { score } from './score';

const SCHEMA_VERSION = 1;
const MAX_POINTS = 64;

/** Seconds ahead, and the seconds to add there. */
export type CurvePoint = [ahead: number, shift: number];

interface FittedCurve {
  points: CurvePoint[];
  days: number;
  samples: number;
  near_quantile: number;
}

/** The exported file. */
export interface CurveFile {
  schema_version: number;
  feed: string;
  method: string;
  method_version: number;
  params_hash: string;
  params: Record<string, unknown>;
  fitted: {
    from: string;
    to: string;
    days: number;
    samples: number;
    near_quantile: number;
    far_quantile: number;
  };
  points: CurvePoint[];
  /** By route_id; each replaces `points` on its route. */
  routes?: Record<string, FittedCurve>;
}

// ─── Format ───────────────────────────────────────────────────────────────────

/** The predicted time `t`, made at `madeAt`, moved by a curve. */
export function applyCurve(
  points: readonly CurvePoint[],
  t: number,
  madeAt: number
): number {
  const ahead = t - madeAt;
  if (ahead <= 0) {
    return t;
  }
  let i = 0;
  while (i < points.length && points[i][0] < ahead) {
    i++;
  }
  let shift: number;
  if (i === 0) {
    shift = points[0][1];
  } else if (i === points.length) {
    shift = points[i - 1][1];
  } else {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    shift = y0 + ((y1 - y0) * (ahead - x0)) / (x1 - x0);
  }
  return madeAt + Math.floor(Math.max(0, ahead + shift) + 0.5);
}

/** Why `points` is not a curve, or null when it is one. */
function pointsProblem(points: unknown): string | null {
  if (!Array.isArray(points) || !points.length || points.length > MAX_POINTS) {
    return `needs 1 to ${MAX_POINTS} points`;
  }
  let lastAhead = -1;
  let lastTotal = 0;
  for (const p of points as unknown[]) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger)) {
      return 'a point is not two integers';
    }
    const [ahead, shift] = p as CurvePoint;
    if (ahead < 0 || ahead <= lastAhead) {
      return 'seconds ahead do not increase from 0 or more';
    }
    if (ahead + shift < lastTotal) {
      return 'shifted times are negative or decrease';
    }
    lastAhead = ahead;
    lastTotal = ahead + shift;
  }
  return null;
}

/** Why `file` would be rejected, or null when it is valid. */
export function curveProblem(file: unknown): string | null {
  const f = (file ?? {}) as Partial<CurveFile>;
  if (f.schema_version !== SCHEMA_VERSION) {
    return `unknown schema_version ${String(f.schema_version)}`;
  }
  if (
    ![f.feed, f.method, f.params_hash].every((s) => s && typeof s === 'string')
  ) {
    return 'feed, method or params_hash is missing';
  }
  if (!Number.isInteger(f.method_version)) {
    return 'method_version is missing';
  }
  const problem = pointsProblem(f.points);
  if (problem) {
    return problem;
  }
  for (const [route, curve] of Object.entries(f.routes ?? {})) {
    const problem = pointsProblem(curve?.points);
    if (problem) {
      return `route ${route}: ${problem}`;
    }
  }
  return null;
}

/** The file's text, with each point on one line. */
export function serializeCurve(file: CurveFile): string {
  // A string never holds a raw line break, so only arrays can match.
  const text = JSON.stringify(file, null, 2).replace(
    /\[\n\s+(-?\d+),\n\s+(-?\d+)\n\s+\]/g,
    '[$1, $2]'
  );
  return `${text}\n`;
}

// ─── Fitting ──────────────────────────────────────────────────────────────────

/** Seconds ahead a curve has a point at, if there are enough samples there. */
export const KNOTS = [
  0, 60, 120, 180, 300, 420, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200,
  10800,
];
const MIN_KNOT_SAMPLES = 100;
/** Quantiles of actual - predicted to choose from, used up to `NEAR_END`. */
const NEAR_QUANTILES = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5];
const NEAR_END = 900;
const FAR_QUANTILE = 0.5;
const FAR_START = 1800;
/** Share of the days, in time order, that come before a split. */
export const FIT_SHARE = 0.7;
export const MIN_FIT_DAYS = 5;
export const MIN_TEST_DAYS = 2;
export const MIN_ROUTE_DAYS = 8;
const MIN_ROUTE_NEAR_SAMPLES = 1000;

/** Largest error told apart, in seconds. */
const MAX_ERROR = 10800;
const ERRORS = 2 * MAX_ERROR + 1;

/** The knot whose stretch, halfway to its neighbors, holds each second. */
const KNOT_AT = Uint8Array.from(
  { length: KNOTS[KNOTS.length - 1] + 1 },
  (_, ahead) =>
    KNOTS.findIndex(
      (k, i) => i === KNOTS.length - 1 || ahead < (k + KNOTS[i + 1]) / 2
    )
);

/** Counts of actual - predicted, to the second, around each knot. */
class KnotErrors {
  n = new Uint32Array(KNOTS.length);
  private counts = new Uint32Array(KNOTS.length * ERRORS);

  add(ahead: number, error: number): void {
    const s = Math.round(ahead);
    if (s <= 0 || s >= KNOT_AT.length) {
      return;
    }
    const knot = KNOT_AT[s];
    const e = Math.max(-MAX_ERROR, Math.min(MAX_ERROR, Math.round(error)));
    this.n[knot]++;
    this.counts[knot * ERRORS + e + MAX_ERROR]++;
  }

  get samples(): number {
    return this.n.reduce((a, b) => a + b, 0);
  }

  /** Samples around the knots up to `NEAR_END`. */
  get nearSamples(): number {
    return this.n.reduce((a, b, i) => (KNOTS[i] <= NEAR_END ? a + b : a), 0);
  }

  /** Linear between the two nearest errors in order. */
  private quantile(knot: number, q: number): number {
    const at = q * (this.n[knot] - 1);
    const below = Math.floor(at);
    let seen = 0;
    let low: number | null = null;
    for (let i = 0; i < ERRORS; i++) {
      seen += this.counts[knot * ERRORS + i];
      if (low === null && seen > below) {
        low = i;
      }
      if (low !== null && seen > Math.ceil(at)) {
        return low + (i - low) * (at - below) - MAX_ERROR;
      }
    }
    return 0;
  }

  points(near: number): CurvePoint[] {
    const out: CurvePoint[] = [];
    let total = 0;
    for (const [i, knot] of KNOTS.entries()) {
      if (this.n[i] < MIN_KNOT_SAMPLES) {
        continue;
      }
      const far = Math.max(
        0,
        Math.min(1, (knot - NEAR_END) / (FAR_START - NEAR_END))
      );
      const q = near + (FAR_QUANTILE - near) * far;
      total = Math.max(total, Math.round(knot + this.quantile(i, q)));
      out.push([knot, total - knot]);
    }
    return out;
  }
}

/** Trip numbers by service date. */
type Days = Map<string, number[]>;

/** The trips on `dates` that were predicted before a stop was served. */
function predictedDays(
  data: Dataset,
  table: PredictionTable,
  dates: Set<string>
): Days {
  const days: Days = new Map();
  data.tripList.forEach((trip, tn) => {
    const sampled =
      dates.has(trip.serviceDate) &&
      trip.visits.some((visit, v) => {
        const g = data.visitStart[tn] + v;
        const actual = actualTime(visit);
        return (
          actual !== null &&
          table.start[g] < table.start[g + 1] &&
          table.ts[table.start[g]] <= actual - SAMPLE_STEP
        );
      });
    if (sampled) {
      const trips = days.get(trip.serviceDate);
      if (trips) {
        trips.push(tn);
      } else {
        days.set(trip.serviceDate, [tn]);
      }
    }
  });
  return days;
}

/** Hands on every sample of `trips` with a prediction. */
function walk(
  data: Dataset,
  table: PredictionTable,
  trips: number[],
  visit: (prediction: InEffect, ahead: number, actual: number) => void
): void {
  const prediction = new InEffect(table);
  for (const tn of trips) {
    for (const [v, stop] of data.tripList[tn].visits.entries()) {
      const actual = actualTime(stop);
      if (actual === null) {
        continue;
      }
      prediction.open(data.visitStart[tn] + v, stop);
      for (let k = SAMPLES; k > 0; k--) {
        prediction.advance(actual - k * SAMPLE_STEP);
        if (prediction.has) {
          visit(prediction, k * SAMPLE_STEP, actual);
        }
      }
    }
  }
}

/**
 * A curve from `days`: the near quantile that scores best on the later days
 * when fitted on the earlier ones, then fitted on all of them. Null when they
 * hold too little to fit or to choose on.
 */
function fitDays(
  data: Dataset,
  table: PredictionTable,
  days: Days,
  benchmark: Benchmark
): { curve: FittedCurve; nearSamples: number } | null {
  const dates = [...days.keys()].sort();
  const cut = Math.floor(dates.length * FIT_SHARE);
  const tripsOf = (part: string[]) => part.flatMap((d) => days.get(d)!);
  const errors = new KnotErrors();
  walk(data, table, tripsOf(dates.slice(0, cut)), (p, _, actual) =>
    errors.add(p.value - p.madeAt, actual - p.value)
  );
  const candidates = NEAR_QUANTILES.map((near) => ({
    near,
    points: errors.points(near),
    tally: new BenchmarkTally(benchmark),
  })).filter((c) => c.points.length);
  walk(data, table, tripsOf(dates.slice(cut)), (p, ahead, actual) => {
    for (const { points, tally } of candidates) {
      tally.add(ahead, applyCurve(points, p.value, p.madeAt) - actual);
    }
    errors.add(p.value - p.madeAt, actual - p.value);
  });
  let best: { near: number; accurate: number } | null = null;
  for (const { near, tally } of candidates) {
    const { accurate } = tally.score();
    if (accurate !== null && (!best || accurate > best.accurate)) {
      best = { near, accurate };
    }
  }
  return (
    best && {
      curve: {
        points: errors.points(best.near),
        days: dates.length,
        samples: errors.samples,
        near_quantile: best.near,
      },
      nearSamples: errors.nearSamples,
    }
  );
}

/** `days` by route, for the trips that have one. */
function daysByRoute(data: Dataset, days: Days): Map<string, Days> {
  const out = new Map<string, Days>();
  for (const [date, trips] of days) {
    for (const tn of trips) {
      const { routeId } = data.tripList[tn];
      if (!routeId) {
        continue;
      }
      const route: Days = out.get(routeId) ?? new Map();
      out.set(routeId, route);
      route.set(date, [...(route.get(date) ?? []), tn]);
    }
  }
  return out;
}

// ─── Preview ──────────────────────────────────────────────────────────────────

/** `table` with every prediction moved by the curve of its route. */
export function shiftTable(
  data: Dataset,
  table: PredictionTable,
  file: Pick<CurveFile, 'points' | 'routes'>
): PredictionTable {
  const routes = new Map(Object.entries(file.routes ?? {}));
  const arr = table.arr.slice();
  const dep = table.dep.slice();
  data.tripList.forEach((trip, tn) => {
    const points = routes.get(trip.routeId)?.points ?? file.points;
    const end = table.start[data.visitStart[tn + 1]];
    for (let i = table.start[data.visitStart[tn]]; i < end; i++) {
      arr[i] = applyCurve(points, arr[i], table.ts[i]);
      dep[i] = applyCurve(points, dep[i], table.ts[i]);
    }
  });
  return { ...table, arr, dep };
}

export interface CurveOptions {
  producer: string;
  /** What the file says about where the predictions came from. */
  source: Pick<
    CurveFile,
    'feed' | 'method' | 'method_version' | 'params_hash' | 'params'
  >;
  /** The service dates to use, all replayed with `source`. */
  dates: string[];
  /** The first date to test on; those before it are fitted on. */
  testFrom: string;
  /** Give routes with enough data a curve of their own. */
  perRoute: boolean;
  benchmark: Benchmark;
}

/** How the test days score, in seconds where not a share. */
export interface CurveScore {
  benchmark: BenchmarkScore;
  mae: number | null;
  bias: number | null;
}

export type CurveResult =
  | {
      state: 'fitted';
      file: CurveFile;
      /** Routes seen on the fit days. */
      routes: number;
      test: { from: string; to: string; days: number; samples: number };
      without: CurveScore;
      with: CurveScore;
    }
  | { state: 'days'; fit: number; test: number }
  | { state: 'samples' };

/**
 * Fits a curve on the days before `testFrom`, and scores the predictions with
 * and without it on the days from there, over the same samples.
 */
export function fitCurve(data: Dataset, options: CurveOptions): CurveResult {
  const { source, dates, testFrom, benchmark } = options;
  const table = data.predictions.get(options.producer);
  if (!table) {
    throw new Error(`no predictions of ${options.producer}`);
  }
  const daysOf = (part: string[]) => predictedDays(data, table, new Set(part));
  const fit = daysOf(dates.filter((d) => d < testFrom));
  const testDates = [...daysOf(dates.filter((d) => d >= testFrom)).keys()];
  testDates.sort();
  if (fit.size < MIN_FIT_DAYS || testDates.length < MIN_TEST_DAYS) {
    return { state: 'days', fit: fit.size, test: testDates.length };
  }
  const feed = fitDays(data, table, fit, benchmark);
  if (!feed) {
    return { state: 'samples' };
  }

  const byRoute = daysByRoute(data, fit);
  const routes: [string, FittedCurve][] = [];
  for (const [routeId, days] of options.perRoute ? byRoute : []) {
    const own =
      days.size >= MIN_ROUTE_DAYS && fitDays(data, table, days, benchmark);
    if (own && own.nearSamples >= MIN_ROUTE_NEAR_SAMPLES) {
      routes.push([routeId, own.curve]);
    }
  }

  const { points, ...fitted } = feed.curve;
  const fitDates = [...fit.keys()].sort();
  const file: CurveFile = {
    schema_version: SCHEMA_VERSION,
    ...source,
    fitted: {
      from: fitDates[0],
      to: fitDates[fitDates.length - 1],
      ...fitted,
      far_quantile: FAR_QUANTILE,
    },
    points,
    ...(routes.length && { routes: Object.fromEntries(routes) }),
  };
  const problem = curveProblem(file);
  if (problem) {
    throw new Error(`invalid curve: ${problem}`);
  }

  const report = score(
    {
      ...data,
      predictions: new Map([
        ['without', table],
        ['with', shiftTable(data, table, file)],
      ]),
    },
    {
      timeZone: 'UTC',
      filter: { serviceDates: testDates },
      benchmarks: [benchmark],
    }
  );
  const scoreOf = (producer: string): CurveScore => ({
    benchmark: report.benchmarks[benchmark.id][producer],
    mae: report.overall.producers[producer].mae,
    bias: report.overall.producers[producer].bias,
  });
  return {
    state: 'fitted',
    file,
    routes: byRoute.size,
    test: {
      from: testDates[0],
      to: testDates[testDates.length - 1],
      days: testDates.length,
      samples: report.counts.shared,
    },
    without: scoreOf('without'),
    with: scoreOf('with'),
  };
}
