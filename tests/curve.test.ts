import { describe, expect, it } from 'vitest';
import { BENCHMARKS } from '../src/metrics/benchmarks';
import {
  applyCurve,
  curveProblem,
  fitCurve,
  KNOTS,
  serializeCurve,
  shiftTable,
  type CurveFile,
  type CurveOptions,
  type CurvePoint,
} from '../src/metrics/curve';
import { buildDataset, type Dataset } from '../src/metrics/dataset';
import { parseManifest } from '../src/modules/methods-manifest';
import {
  curveFileName,
  curveRefusal,
  curvesPage,
  defaultSplit,
} from '../src/modules/curve-view';
import {
  recordedOption,
  variantOptions,
} from '../src/modules/producer-options';

const POINTS: CurvePoint[] = [
  [60, -10],
  [300, -80],
  [900, -140],
  [1800, 120],
];
const SOURCE = {
  feed: 'harbor',
  method: 'moonphase',
  method_version: 3,
  params_hash: 'aaaaaaaa',
  params: { pull: 2, note: '[ 1, 2 ]' },
};

function file(points: unknown, routes?: unknown): unknown {
  return { schema_version: 1, ...SOURCE, fitted: {}, points, routes };
}

const day = (n: number) =>
  new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);

/** Seeded, uniform in 0 to 1. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 2 ** 32;
  };
}

/**
 * `days` days of trips to one stop, predicted each minute from 40 min before,
 * `late(day, route)` seconds later than the vehicle came, give or take
 * `spread`. A route runs on the days `runs` allows.
 */
function dataset(
  days: number,
  late: (day: number, route: string) => number,
  {
    spread = 20,
    routes = ['R1'],
    runs = () => true,
  }: {
    spread?: number;
    routes?: string[];
    runs?: (day: number, route: string) => boolean;
  } = {}
): Dataset {
  const rand = random(7);
  const iso = (t: number) => new Date(t * 1000).toISOString();
  return buildDataset(
    Array.from({ length: days }, (_, d) => {
      const trips = routes
        .filter((r) => runs(d, r))
        .flatMap((route) =>
          Array.from({ length: 12 }, (_, n) => ({
            route,
            id: `${route}-${n}`,
            actual: Date.parse(`${day(d)}T08:00:00Z`) / 1000 + n * 3600,
          }))
        );
      const base = (id: string) => ({
        service_date: day(d),
        trip_id_performed: id,
        trip_id_scheduled: id,
      });
      return {
        trips_performed: trips.map((t) => ({
          ...base(t.id),
          route_id: t.route,
        })),
        stop_visits: trips.map((t) => ({
          ...base(t.id),
          scheduled_stop_sequence: '1',
          stop_id: 'A',
          actual_arrival_time: iso(t.actual),
        })),
        vehicle_locations: [],
        stop_time_predictions: trips.flatMap((t) =>
          Array.from({ length: 40 }, (_, k) => {
            const madeAt = t.actual - (40 - k) * 60;
            const error =
              late(d, t.route) + Math.round((rand() * 2 - 1) * spread);
            return {
              ...base(t.id),
              producer: 'p',
              scheduled_stop_sequence: '1',
              prediction_timestamp: iso(madeAt),
              predicted_arrival_time: iso(t.actual + error),
            };
          })
        ),
      };
    })
  );
}

function fit(data: Dataset, days: number, over: Partial<CurveOptions> = {}) {
  const dates = Array.from({ length: days }, (_, d) => day(d));
  return fitCurve(data, {
    producer: 'p',
    source: SOURCE,
    dates,
    testFrom: defaultSplit(dates),
    perRoute: false,
    benchmark: BENCHMARKS[0],
    ...over,
  });
}

function fitted(...args: Parameters<typeof fit>) {
  const result = fit(...args);
  if (result.state !== 'fitted') {
    throw new Error(JSON.stringify(result));
  }
  return result;
}

describe('the format', () => {
  it('moves times as the shared vectors say', () => {
    const vectors = [
      [990, 990],
      [1000, 1000],
      [1005, 1000],
      [1030, 1020],
      [1060, 1050],
      [1180, 1135],
      [1300, 1220],
      [1600, 1490],
      [1900, 1760],
      [2350, 2340],
      [2800, 2920],
      [4600, 4720],
    ];
    expect(vectors.map(([t]) => [t, applyCurve(POINTS, t, 1000)])).toEqual(
      vectors
    );
    expect(applyCurve(POINTS, NaN, 1000)).toBeNaN();
  });

  it('accepts what fits and refuses the rest', () => {
    expect(curveProblem(file(POINTS))).toBeNull();
    expect(curveProblem(file([[0, 0]], { R1: { points: POINTS } }))).toBeNull();
    // Shifted times may stand still, but not run back.
    expect(curveProblem(file([[60, 0], [120, -60]]))).toBeNull(); // prettier-ignore
    const bad: unknown[] = [
      undefined,
      [],
      Array.from({ length: 65 }, (_, i) => [i, 0]),
      [[60, 0.5]],
      [[60]],
      [[-1, 5]],
      [[60, -61]],
      [[60, 0], [60, 1]], // prettier-ignore
      [[60, 0], [120, -61]], // prettier-ignore
    ];
    for (const points of bad) {
      expect(curveProblem(file(points))).not.toBeNull();
      expect(curveProblem(file(POINTS, { R1: { points } }))).toContain('R1');
    }
    expect(curveProblem(null)).not.toBeNull();
    const good = file(POINTS) as CurveFile;
    expect(curveProblem({ ...good, schema_version: 2 })).not.toBeNull();
    expect(curveProblem({ ...good, params_hash: '' })).not.toBeNull();
  });

  it('writes a point per line and nothing else differently', () => {
    const value = file(POINTS) as CurveFile;
    const text = serializeCurve(value);
    expect(text).toContain('\n    [300, -80],\n');
    expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(value)));
  });
});

describe('fitting', () => {
  it('finds a known bias, and scores better without it', () => {
    const result = fitted(
      dataset(10, () => 150),
      10
    );
    // Predictions are 150 s late, so the shift is about -150 s; the near end
    // leans early and errors spread 20 s.
    for (const [ahead, shift] of result.file.points) {
      if (ahead >= 300) {
        expect(shift).toBeGreaterThanOrEqual(-171);
        expect(shift).toBeLessThanOrEqual(-129);
      }
    }
    expect(result.without.bias).toBeCloseTo(150, -1);
    expect(Math.abs(result.with.bias!)).toBeLessThan(25);
    expect(result.with.benchmark.accurate!).toBeGreaterThan(
      result.without.benchmark.accurate! + 0.3
    );
    expect(result.with.benchmark.n).toBe(result.without.benchmark.n);
  });

  it('is valid after rounding, however wild the errors', () => {
    for (const spread of [1, 400, 3000]) {
      const { file } = fitted(
        dataset(8, (d) => d * 90 - 200, { spread }),
        8
      );
      expect(curveProblem(file)).toBeNull();
      expect(file.points.every(([k]) => KNOTS.includes(k))).toBe(true);
    }
  });

  it('never looks at the test days', () => {
    // From the first test day on, the bias turns around.
    const steady = fitted(
      dataset(10, () => 150),
      10
    );
    const turned = fitted(
      dataset(10, (d) => (d < 7 ? 150 : -400)),
      10
    );
    expect(turned.file).toEqual(steady.file);
    expect(turned.file.fitted).toMatchObject({
      from: day(0),
      to: day(6),
      days: 7,
    });
    expect(turned.test).toMatchObject({ from: day(7), to: day(9), days: 3 });
    expect(turned.with.mae!).toBeGreaterThan(turned.without.mae!);
  });

  it('previews exactly the exported curve', () => {
    const data = dataset(10, () => 150);
    const result = fitted(data, 10);
    const table = data.predictions.get('p')!;
    const read = JSON.parse(serializeCurve(result.file)) as CurveFile;
    const shifted = shiftTable(data, table, read);
    let sum = 0;
    let n = 0;
    data.tripList.forEach((trip, tn) => {
      const [i, end] = [table.start[tn], table.start[tn + 1]];
      if (trip.serviceDate >= day(7)) {
        // One row per sample, all of them before the stop is served.
        for (let r = i; r < end; r++) {
          sum += shifted.arr[r] - trip.visits[0].actArr!;
          n++;
        }
      }
    });
    expect(result.test.samples).toBe(n);
    expect(result.with.bias).toBeCloseTo(sum / n, 6);
  });

  it('says so when there are too few days or samples', () => {
    const data = dataset(6, () => 60);
    expect(fit(data, 6)).toEqual({ state: 'days', fit: 4, test: 2 });
    expect(fit(data, 6, { testFrom: day(5) })).toEqual({
      state: 'days',
      fit: 5,
      test: 1,
    });
    // A day in the archive without predictions does not count.
    const gap = dataset(8, () => 60, { runs: (d) => d !== 1 });
    expect(fit(gap, 8, { testFrom: day(5) })).toEqual({
      state: 'days',
      fit: 4,
      test: 3,
    });
    const far = { ...BENCHMARKS[0], buckets: [{ from: 7200, to: 9000, sooner: 1, later: 1 }] }; // prettier-ignore
    expect(
      fit(
        dataset(8, () => 60),
        8,
        { benchmark: far }
      )
    ).toEqual({
      state: 'samples',
    });
  });

  it('gives a route its own curve only with enough days', () => {
    // R3 runs on 7 of the 10 fit days.
    const late = (_: number, r: string) => ({ R1: 200, R2: -200, R3: 60 })[r]!;
    const data = dataset(14, late, {
      routes: ['R1', 'R2', 'R3'],
      runs: (d, r) => r !== 'R3' || d < 7 || d >= 10,
    });
    const options = { testFrom: day(10) };
    expect(fitted(data, 14, options).file.routes).toBeUndefined();
    const { file, routes, ...scores } = fitted(data, 14, {
      ...options,
      perRoute: true,
    });
    expect(routes).toBe(3);
    expect(Object.keys(file.routes!).sort()).toEqual(['R1', 'R2']);
    const at = (points: CurvePoint[]) => new Map(points).get(1200)!;
    expect(at(file.routes!.R1.points)).toBeLessThan(-150);
    expect(at(file.routes!.R2.points)).toBeGreaterThan(150);
    expect(file.routes!.R1).toMatchObject({ days: 10 });
    expect(scores.with.mae!).toBeLessThan(scores.without.mae!);

    // R3 is moved by the feed's curve.
    const table = data.predictions.get('p')!;
    const shifted = shiftTable(data, table, file);
    const tn = data.tripList.findIndex((t) => t.routeId === 'R3');
    const i = table.start[tn];
    expect(shifted.arr[i]).toBe(
      applyCurve(file.points, table.arr[i], table.ts[i])
    );
  });
});

describe('what can be fitted', () => {
  const text = (en: string) => ({ en });
  const variant = (id: string, over: object = {}) => ({
    id,
    producer: `gtfs.zone/${id}`,
    method: 'moonphase',
    params: { pull: 2 },
    params_hash: `hash-${id}`,
    ...over,
  });
  const result = parseManifest({
    schema_version: 1,
    methods: {
      moonphase: {
        version: 3,
        name: text('Moon <phase>'),
        summary: text('Tides.'),
        credits: [{ project: 'Lunar Lab' }],
      },
    },
    variants: [
      variant('plain', { curve: null }),
      variant('bent', { curve: { points: [[0, 0]] } }),
    ],
  });
  const built = (version: number) => ({
    version,
    params_hash: 'hash-plain',
    rows: 1,
    bytes: 1,
  });
  const days = Object.fromEntries(
    [3, 2, 3].map((version, i) => [
      day(i),
      {
        trips: 1,
        predictions: 1,
        coverage: 1,
        variants: { plain: built(version) },
      },
    ])
  );
  const [plain, bent] = variantOptions(
    days,
    Object.keys(days),
    result.state === 'ok' ? result.manifest : null
  );

  it('refuses recorded predictions and those that have a curve', () => {
    expect(curveRefusal(plain)).toBeNull();
    expect(curveRefusal(bent)).toContain('already has a curve');
    expect(curveRefusal(recordedOption('agency'))).toContain('Recorded');
  });

  it('uses only days of the version the file names', () => {
    expect(plain.dates).toHaveLength(3);
    expect(plain.currentDates).toEqual([day(0), day(2)]);
  });

  it('names the file safely and explains itself', () => {
    const named = { ...(file(POINTS) as CurveFile), feed: '../a b' };
    expect(curveFileName(named)).toBe('.._a_b-moonphase-curve.json');
    const html = curvesPage().render();
    expect(html).toContain('orbit.dtu.dk');
    expect(html).not.toContain('{');
  });
});
