import { describe, expect, it } from 'vitest';
import {
  buildDataset,
  PredictionBuilder,
  type Dataset,
} from '../src/metrics/dataset';
import { ghostsAt } from '../src/metrics/ghosts';
import {
  distAtSchedule,
  LineCache,
  pointAt,
  stopPolyline,
} from '../src/metrics/polyline';
import { score } from '../src/metrics/score';
import { STOPS, at, fixturePackage, predictions, D } from './fixture';

/** Add a producer's rows for stop C to a built dataset, as a tick does. */
function add(
  data: Dataset,
  producer: string,
  rows: Parameters<typeof predictions>[0]
): void {
  const builder = new PredictionBuilder(data.performed);
  builder.add(predictions(rows), producer);
  for (const [name, table] of builder.finish(data)) {
    data.predictions.set(name, table);
  }
}

describe('dataset', () => {
  it('joins predictions on scheduled_stop_sequence', () => {
    const data = buildDataset([fixturePackage()]);
    expect(data.recorded).toEqual(['p']);
    // Both rows land on the visit at stop_sequence 30, the trip's third.
    const g = data.visitStart[data.tripIndex.get(`${D}|T1`)!] + 2;
    const { start, ts } = data.predictions.get('p')!;
    expect([...ts.slice(start[g], start[g + 1])]).toEqual([
      at('10:00'),
      at('10:10'),
    ]);
    expect(ts.length).toBe(2);
    expect(data.unresolvedPredictions).toBe(0);
  });

  it('drops predictions without scheduled_stop_sequence', () => {
    const pkg = fixturePackage();
    for (const r of pkg.stop_time_predictions) {
      delete r.scheduled_stop_sequence;
    }
    const data = buildDataset([pkg]);
    expect(data.predictions.size).toBe(0);
    expect(data.unresolvedPredictions).toBe(2);
  });

  it('adds a producer to a built dataset under the name asked for', () => {
    const data = buildDataset([fixturePackage()]);
    add(data, 'q', [['10:05', '10:25']]);
    expect([...data.predictions.keys()]).toEqual(['p', 'q']);
    expect([...data.predictions.get('q')!.arr]).toEqual([at('10:25')]);
    expect(data.recorded).toEqual(['p']);
  });
});

describe('trip line', () => {
  const trip = buildDataset([fixturePackage()]).trips.get(`${D}|T1`)!;
  const line = stopPolyline(trip, STOPS)!;

  it('finds where the schedule has the vehicle', () => {
    expect(distAtSchedule(line, at('09:00'))).toBe(0);
    expect(distAtSchedule(line, at('11:00'))).toBe(line.cum[2]);
    expect(pointAt(line, distAtSchedule(line, at('10:05')))[0]).toBeCloseTo(
      0.005,
      6
    );
  });
});

describe('score', () => {
  const options = { timeZone: 'UTC' };

  it('samples every visit with an actual time each minute back to 3 h', () => {
    const report = score(buildDataset([fixturePackage()]), options);
    expect(report.counts.visitsWithActual).toBe(3);
    expect(report.counts.samples).toBe(3 * 180);
    expect(report.byHorizon.map((g) => [g.key, g.samples / 3])).toEqual([
      ['0-5', 5],
      ['5-15', 10],
      ['15-30', 15],
      ['30-60', 30],
      ['60-180', 120],
    ]);
  });

  it('scores the prediction in effect at each sample', () => {
    const report = score(buildDataset([fixturePackage()]), options);
    const p = report.overall.producers.p;
    // 10 samples at -300 s, 15 at -60 s.
    expect(p.n).toBe(25);
    expect(p.mae).toBe(156);
    expect(p.bias).toBe(-156);
    expect(p.median).toBe(65);
    expect(p.p90).toBe(305);
    expect(p.coverage).toBe(25 / 540);
    expect(report.counts.visitsScored).toBe(1);
    expect(report.limiting).toBeNull();
  });

  it('compares errors on the samples every producer covers', () => {
    const data = buildDataset([fixturePackage()]);
    const alone = score(data, options);
    // Exact from 10:15 on, so 10 shared samples.
    add(data, 'q', [['10:15', '10:25']]);
    const both = score(data, { ...options, producers: ['q', 'p'] });
    expect(both.producers).toEqual(['q', 'p']);
    expect(both.counts.samples).toBe(alone.counts.samples);
    expect(both.counts.shared).toBe(10);
    expect(both.overall.producers.p.n).toBe(10);
    expect(both.overall.producers.p.mae).toBe(60);
    expect(both.overall.producers.q.mae).toBe(0);
    expect(both.overall.producers.p.coverage).toBe(
      alone.overall.producers.p.coverage
    );
    expect(both.limiting).toEqual({ producer: 'q', samples: 15 });
  });

  it('names the lowest coverage when samples are only missed together', () => {
    const data = buildDataset([fixturePackage()]);
    add(data, 'q', [['10:15', '10:25']]);
    add(data, 'r', [['10:15', '10:25']]);
    const report = score(data, { ...options, producers: ['p', 'q', 'r'] });
    expect(report.limiting).toEqual({ producer: 'q', samples: 0 });
  });

  it('leaves withdrawn samples out', () => {
    const report = score(
      buildDataset([
        fixturePackage([
          ['10:00', '10:20'],
          ['10:10', '10:24'],
          ['10:20', null],
        ]),
      ]),
      options
    );
    expect(report.overall.producers.p.n).toBe(20);
    expect(report.overall.producers.p.coverage).toBe(20 / 540);
  });

  it('counts arrivals scored against a predicted departure', () => {
    const data = buildDataset([fixturePackage()]);
    add(data, 'q', [
      ['10:05', null, '10:25'],
      ['10:20', '10:25'],
    ]);
    const report = score(data, { ...options, producers: ['p', 'q'] });
    expect(report.counts.shared).toBe(20);
    expect(report.substituted).toEqual({
      p: { arrivals: 0, departures: 0 },
      q: { arrivals: 15, departures: 0 },
    });
  });

  it('scores nothing without producers, on the same samples', () => {
    const data = buildDataset([fixturePackage()]);
    const none = score(data, { ...options, producers: [] });
    expect(none.counts.samples).toBe(540);
    expect(none.counts.shared).toBe(0);
    const unknown = score(data, { ...options, producers: ['p', 'x'] });
    expect(unknown.overall.producers.x.coverage).toBe(0);
    expect(unknown.limiting).toEqual({ producer: 'x', samples: 25 });
  });

  it('scores only the trips and stops the filter keeps', () => {
    const data = buildDataset([fixturePackage()]);
    const all = score(data, options);
    const route = score(data, { ...options, filter: { routeId: 'R1' } });
    expect(route.counts).toEqual(all.counts);
    const trip = score(data, { ...options, filter: { tripKey: `${D}|T1` } });
    expect(trip.counts.shared).toBe(25);
    const other = score(data, { ...options, filter: { routeId: 'R2' } });
    expect(other.counts.trips).toBe(0);
    expect(other.counts.samples).toBe(0);
    const stopB = score(data, { ...options, filter: { stopIds: ['B'] } });
    expect(stopB.counts.trips).toBe(1);
    expect(stopB.counts.visits).toBe(1);
    expect(stopB.counts.shared).toBe(0);
    const stopC = score(data, { ...options, filter: { stopIds: ['C'] } });
    expect(stopC.counts.shared).toBe(25);
  });

  it('breaks samples down by local hour', () => {
    const report = score(buildDataset([fixturePackage()]), {
      timeZone: 'America/New_York',
    });
    expect(report.byHour.map((g) => g.key)).toEqual(['2', '3', '4', '5']);
    expect(report.byRoute.map((g) => g.key)).toEqual(['R1']);
    expect(report.byDate.map((g) => g.key)).toEqual([D]);
  });
});

describe('ghosts', () => {
  const data = buildDataset([fixturePackage(undefined, [['10:15', 0.012]])]);
  const lines = new LineCache(STOPS);
  add(data, 'q', [['10:00', '10:20']]);

  it('places each producer where its delay puts the vehicle', () => {
    const ghosts = ghostsAt(data, lines, at('10:16'), ['p', 'q'], 300);
    const by = Object.fromEntries(ghosts.map((g) => [g.producer, g]));
    expect(ghosts.every((g) => g.tripKey === `${D}|T1`)).toBe(true);
    expect(by.p.fromLat).toBe(0.012);
    // On time: scheduled position at 10:16, 60% from B to C.
    expect(by.q.lat).toBeCloseTo(0.016, 6);
    // p predicts C at 10:24, 4 min late: scheduled position at 10:12.
    expect(by.p.lat).toBeCloseTo(0.012, 6);
  });

  it('skips stale fixes, other trips and producers not loaded', () => {
    expect(ghostsAt(data, lines, at('10:21'), ['p'], 300)).toEqual([]);
    expect(
      ghostsAt(data, lines, at('10:16'), ['p'], 300, { routeId: 'R2' })
    ).toEqual([]);
    expect(ghostsAt(data, lines, at('10:16'), ['x'], 300)).toEqual([]);
  });
});
