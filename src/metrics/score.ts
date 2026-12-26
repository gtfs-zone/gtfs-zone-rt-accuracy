/**
 * Samples every stop visit with an actual time at each full minute before it,
 * back to 3 h, and scores the prediction each producer had in effect. The
 * grid depends on the actual time alone, so which producers are compared never
 * moves a sample. Errors are predicted - actual, so a positive bias means
 * predictions were late.
 *
 * A sample counts towards the error stats only when every compared producer
 * had a prediction; coverage is the share of all samples where one had one.
 */

import {
  BENCHMARKS,
  BenchmarkTally,
  type Benchmark,
  type BenchmarkScore,
} from './benchmarks';
import type { Dataset, PredictionTable, Trip } from './dataset';

const SAMPLE_STEP = 60;
/** Seconds before the actual time, above the first bound up to the second. */
const HORIZONS: [number, number][] = [
  [0, 300],
  [300, 900],
  [900, 1800],
  [1800, 3600],
  [3600, 10800],
];
const SAMPLES = HORIZONS[HORIZONS.length - 1][1] / SAMPLE_STEP;
/** The horizon bucket of the sample `k` steps before the actual time. */
const BUCKET = Uint8Array.from({ length: SAMPLES + 1 }, (_, k) =>
  Math.max(
    0,
    HORIZONS.findIndex(([, hi]) => k * SAMPLE_STEP <= hi)
  )
);
/** Width of an |error| histogram bin, in seconds. */
const BIN = 10;
/** Bins up to 3 h; the last one holds everything above. */
const BINS = 1081;

/** Narrows scoring to one route, the visits at some stops, or one trip. */
export interface ScoreFilter {
  routeId?: string;
  /** A stop and its child platforms. */
  stopIds?: string[];
  tripKey?: string;
}

export interface ScoreOptions {
  /** The producers to compare; absent compares all in the dataset. */
  producers?: string[];
  /** IANA zone for the hour-of-day breakdown. */
  timeZone: string;
  filter?: ScoreFilter;
  /** Absent scores the published ones. */
  benchmarks?: readonly Benchmark[];
}

/** Whether `trip` passes the route and trip parts of `filter`. */
export function tripMatches(trip: Trip, filter: ScoreFilter | undefined) {
  if (!filter) {
    return true;
  }
  if (filter.routeId !== undefined && trip.routeId !== filter.routeId) {
    return false;
  }
  if (filter.tripKey !== undefined && trip.key !== filter.tripKey) {
    return false;
  }
  if (filter.stopIds) {
    const ids = filter.stopIds;
    return trip.visits.some((v) => ids.includes(v.stopId));
  }
  return true;
}

export interface ProducerStats {
  /** Share of all the group's samples with a prediction from this producer. */
  coverage: number;
  /** Samples scored: those every compared producer covers. */
  n: number;
  /** Seconds; null when n is 0. */
  mae: number | null;
  median: number | null;
  p90: number | null;
  bias: number | null;
}

export interface GroupStats {
  key: string;
  /** All samples, covered or not. */
  samples: number;
  producers: Record<string, ProducerStats>;
}

/** Scored samples whose predicted event was not the one that was observed. */
export interface Substituted {
  /** Actual arrivals scored against a predicted departure. */
  arrivals: number;
  /** Actual departures scored against a predicted arrival. */
  departures: number;
}

export interface Report {
  /** The compared producers, in the order asked for. */
  producers: string[];
  overall: GroupStats;
  byHorizon: GroupStats[];
  byRoute: GroupStats[];
  byDate: GroupStats[];
  byHour: GroupStats[];
  /** By benchmark id, then producer; over the shared samples. */
  benchmarks: Record<string, Record<string, BenchmarkScore>>;
  counts: {
    trips: number;
    visits: number;
    visitsWithActual: number;
    /** Visits with at least one shared sample. */
    visitsScored: number;
    samples: number;
    /** Samples every compared producer covers. */
    shared: number;
    unresolvedPredictions: number;
  };
  /**
   * The producer that alone keeps the most samples from being shared, and how
   * many. When samples are only ever missed by several at once, the one that
   * covers the fewest, with 0. Null when nothing is lost by comparing.
   */
  limiting: { producer: string; samples: number } | null;
  substituted: Record<string, Substituted>;
}

class Acc {
  covered = 0;
  n = 0;
  sumAbs = 0;
  sum = 0;
  hist = new Uint32Array(BINS);

  add(err: number): void {
    const a = Math.abs(err);
    this.n++;
    this.sumAbs += a;
    this.sum += err;
    this.hist[Math.min(BINS - 1, Math.floor(a / BIN))]++;
  }

  quantile(q: number): number {
    const target = q * this.n;
    let seen = 0;
    for (let i = 0; i < BINS; i++) {
      seen += this.hist[i];
      if (seen >= target && this.hist[i] > 0) {
        return (i + 0.5) * BIN;
      }
    }
    return (BINS - 0.5) * BIN;
  }

  stats(samples: number): ProducerStats {
    const has = this.n > 0;
    return {
      coverage: samples ? this.covered / samples : 0,
      n: this.n,
      mae: has ? this.sumAbs / this.n : null,
      median: has ? this.quantile(0.5) : null,
      p90: has ? this.quantile(0.9) : null,
      bias: has ? this.sum / this.n : null,
    };
  }
}

class Group {
  samples = 0;
  accs: Acc[];

  constructor(producers: number) {
    this.accs = Array.from({ length: producers }, () => new Acc());
  }
}

class Breakdown {
  groups = new Map<string, Group>();

  constructor(private producers: number) {}

  get(key: string): Group {
    let g = this.groups.get(key);
    if (!g) {
      g = new Group(this.producers);
      this.groups.set(key, g);
    }
    return g;
  }
}

function horizonLabel(lo: number, hi: number): string {
  return `${lo / 60}-${hi / 60}`;
}

/** Local hour of day, cached per 15 min since offsets can be half hours. */
function hourOfDay(timeZone: string): (s: number) => number {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    hourCycle: 'h23',
  });
  const cache = new Map<number, number>();
  let last = NaN;
  let lastHour = 0;
  return (s) => {
    const k = Math.floor(s / 900);
    if (k === last) {
      return lastHour;
    }
    let h = cache.get(k);
    if (h === undefined) {
      h = Number(fmt.format(new Date(k * 900 * 1000)));
      cache.set(k, h);
    }
    last = k;
    lastHour = h;
    return h;
  };
}

export function score(data: Dataset, opts: ScoreOptions): Report {
  const producers = opts.producers ?? [...data.predictions.keys()];
  const stopIds = opts.filter?.stopIds ? new Set(opts.filter.stopIds) : null;
  const np = producers.length;
  const tables = producers.map((p): PredictionTable | undefined =>
    data.predictions.get(p)
  );
  const hour = hourOfDay(opts.timeZone);

  const overall = new Group(np);
  const byHorizon = new Breakdown(np);
  const byRoute = new Breakdown(np);
  const byDate = new Breakdown(np);
  const byHour = new Breakdown(np);
  const hourGroups = Array.from({ length: 24 }, (_, h) =>
    byHour.get(String(h))
  );
  const benchmarks = opts.benchmarks ?? BENCHMARKS;
  /** Per producer, one tally per benchmark. */
  const tallies = producers.map(() =>
    benchmarks.map((b) => new BenchmarkTally(b))
  );
  const horizonGroups = HORIZONS.map((_, i) => byHorizon.get(String(i)));

  const counts: Report['counts'] = {
    trips: 0,
    visits: 0,
    visitsWithActual: 0,
    visitsScored: 0,
    samples: 0,
    shared: 0,
    unresolvedPredictions: data.unresolvedPredictions,
  };

  const values = new Float64Array(np);
  const has = new Uint8Array(np);
  const swapped = new Uint8Array(np);
  /** Next row to take effect, and the end of the visit's rows. */
  const next = new Int32Array(np);
  const end = new Int32Array(np);
  /** Samples of the visit each producer covers. */
  const covered = new Int32Array(np);
  /** Samples only this producer is missing from. */
  const alone = new Float64Array(np);
  const swaps = producers.map((): Substituted => ({
    arrivals: 0,
    departures: 0,
  }));

  for (let tn = 0; tn < data.tripList.length; tn++) {
    const trip = data.tripList[tn];
    if (!tripMatches(trip, opts.filter)) {
      continue;
    }
    counts.trips++;
    const tripGroups = [
      overall,
      byRoute.get(trip.routeId || '-'),
      byDate.get(trip.serviceDate),
    ];
    for (let v = 0; v < trip.visits.length; v++) {
      const visit = trip.visits[v];
      if (stopIds && !stopIds.has(visit.stopId)) {
        continue;
      }
      counts.visits++;
      const arrival = visit.actArr !== null;
      const actual = visit.actArr ?? visit.actDep;
      if (actual === null) {
        continue;
      }
      counts.visitsWithActual++;
      counts.samples += SAMPLES;
      const g = data.visitStart[tn] + v;
      for (let p = 0; p < np; p++) {
        const start = tables[p]?.start;
        next[p] = start ? start[g] : 0;
        end[p] = start ? start[g + 1] : 0;
        has[p] = 0;
        covered[p] = 0;
      }
      const sharedBefore = counts.shared;

      for (let k = SAMPLES; k > 0; k--) {
        const s = actual - k * SAMPLE_STEP;
        let covering = 0;
        let missing = -1;
        for (let p = 0; p < np; p++) {
          const table = tables[p];
          let i = next[p];
          if (table && i < end[p] && table.ts[i] <= s) {
            while (i < end[p] && table.ts[i] <= s) {
              i++;
            }
            next[p] = i;
            const arr = table.arr[i - 1];
            const dep = table.dep[i - 1];
            const own = arrival ? arr : dep;
            swapped[p] = Number.isNaN(own) ? 1 : 0;
            values[p] = swapped[p] ? (arrival ? dep : arr) : own;
            has[p] = Number.isNaN(values[p]) ? 0 : 1;
          }
          if (has[p]) {
            covering++;
          } else {
            missing = p;
          }
        }
        const shared = np > 0 && covering === np;
        if (shared) {
          counts.shared++;
          for (let p = 0; p < np; p++) {
            if (swapped[p]) {
              swaps[p][arrival ? 'arrivals' : 'departures']++;
            }
          }
        } else if (np > 1 && covering === np - 1) {
          alone[missing]++;
        }

        const atHorizon = horizonGroups[BUCKET[k]];
        const atHour = hourGroups[hour(s)];
        atHorizon.samples++;
        atHour.samples++;
        if (!covering) {
          continue;
        }
        for (let p = 0; p < np; p++) {
          if (!has[p]) {
            continue;
          }
          covered[p]++;
          atHorizon.accs[p].covered++;
          atHour.accs[p].covered++;
          if (shared) {
            const error = values[p] - actual;
            atHorizon.accs[p].add(error);
            atHour.accs[p].add(error);
            for (const group of tripGroups) {
              group.accs[p].add(error);
            }
            for (const tally of tallies[p]) {
              tally.add(k * SAMPLE_STEP, error);
            }
          }
        }
      }
      for (const group of tripGroups) {
        group.samples += SAMPLES;
        for (let p = 0; p < np; p++) {
          group.accs[p].covered += covered[p];
        }
      }
      if (counts.shared > sharedBefore) {
        counts.visitsScored++;
      }
    }
  }

  const finish = (key: string, g: Group): GroupStats => ({
    key,
    samples: g.samples,
    producers: Object.fromEntries(
      producers.map((name, p) => [name, g.accs[p].stats(g.samples)])
    ),
  });
  const list = (b: Breakdown, order: (a: string, b: string) => number) =>
    [...b.groups.entries()]
      .filter(([, g]) => g.samples > 0)
      .sort(([a], [b]) => order(a, b))
      .map(([key, g]) => finish(key, g));
  const numeric = (a: string, b: string) => Number(a) - Number(b);

  const most = alone.reduce((best, n, p) => (n > alone[best] ? p : best), 0);
  const covers = overall.accs.map((acc) => acc.covered);
  const fewest = covers.indexOf(Math.min(...covers));
  let limiting: Report['limiting'] = null;
  if (alone[most]) {
    limiting = { producer: producers[most], samples: alone[most] };
  } else if (counts.shared < Math.max(0, ...covers)) {
    limiting = { producer: producers[fewest], samples: 0 };
  }

  return {
    producers,
    overall: finish('all', overall),
    byHorizon: list(byHorizon, numeric).map((g) => {
      const [lo, hi] = HORIZONS[Number(g.key)];
      return { ...g, key: horizonLabel(lo, hi) };
    }),
    byRoute: list(byRoute, (a, b) =>
      a.localeCompare(b, 'en', { numeric: true })
    ),
    byDate: list(byDate, (a, b) => a.localeCompare(b)),
    byHour: list(byHour, numeric),
    benchmarks: Object.fromEntries(
      benchmarks.map((b, i) => [
        b.id,
        Object.fromEntries(
          producers.map((name, p) => [name, tallies[p][i].score()])
        ),
      ])
    ),
    counts,
    limiting,
    substituted: Object.fromEntries(producers.map((p, i) => [p, swaps[i]])),
  };
}
