import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BENCHMARKS,
  BenchmarkTally,
  type Benchmark,
} from '../src/metrics/benchmarks';
import { buildDataset } from '../src/metrics/dataset';
import { score } from '../src/metrics/score';
import {
  benchmarkSection,
  benchmarksPage,
} from '../src/modules/benchmark-view';
import { at, D, fixturePackage, iso, predictions } from './fixture';

/** A benchmark that appears nowhere in the app. */
const MOON: Benchmark = {
  id: 'moon',
  name: 'Moon <landing> score',
  by: 'Lunar Lab',
  summary: { en: 'Landings & tides.' },
  buckets: [
    { from: 0, to: 120, sooner: 10, later: 20 },
    { from: 120, to: 300, sooner: 45, later: 75 },
  ],
  ahead: 'actual',
  edges: 'accurate',
  combine: 'mean',
  sources: [{ label: 'moon rules', url: 'https://example.org/moon?a=1&b=2' }],
  credit: { en: 'By A. Crater.' },
};

/** The outcome of one sample of a benchmark with the first window of MOON. */
function outcome(error: number, over: Partial<Benchmark> = {}) {
  const tally = new BenchmarkTally({ ...MOON, combine: 'pooled', ...over });
  tally.add(60, error);
  const { n, soon, late } = tally.score();
  return n === 0 ? 'none' : soon ? 'soon' : late ? 'late' : 'accurate';
}

/** The buckets a sample is counted in. */
function bucketAt(ahead: number, error = 0, over: Partial<Benchmark> = {}) {
  const tally = new BenchmarkTally({ ...MOON, ...over });
  tally.add(ahead, error);
  return tally.score().buckets.findIndex((b) => b.n === 1);
}

describe('benchmark tally', () => {
  it('judges a vehicle that came sooner than predicted by the sooner limit', () => {
    // Predicted later than it came: the vehicle was sooner.
    expect(outcome(10)).toBe('accurate');
    expect(outcome(11)).toBe('soon');
    expect(outcome(15)).toBe('soon');
    // Predicted sooner than it came: the vehicle was later.
    expect(outcome(-15)).toBe('accurate');
    expect(outcome(-20)).toBe('accurate');
    expect(outcome(-21)).toBe('late');
  });

  it('can count the edges of the window as a miss', () => {
    expect(outcome(10, { edges: 'missed' })).toBe('soon');
    expect(outcome(9, { edges: 'missed' })).toBe('accurate');
    expect(outcome(-20, { edges: 'missed' })).toBe('late');
    expect(outcome(-19, { edges: 'missed' })).toBe('accurate');
  });

  it('puts a sample at a bucket edge in the bucket that starts there', () => {
    expect(bucketAt(0)).toBe(0);
    expect(bucketAt(119)).toBe(0);
    expect(bucketAt(120)).toBe(1);
    expect(bucketAt(299)).toBe(1);
    expect(bucketAt(300)).toBe(-1);
  });

  it('buckets by the predicted wait when the benchmark does', () => {
    const ahead = { ahead: 'predicted' } as const;
    expect(bucketAt(60, 60)).toBe(0);
    expect(bucketAt(60, 60, ahead)).toBe(1);
    expect(bucketAt(360, -100, ahead)).toBe(1);
    // The predicted time had passed.
    expect(bucketAt(60, -61, ahead)).toBe(-1);
  });

  it('averages the buckets whatever their sizes, or pools them', () => {
    const fill = (combine: Benchmark['combine']) => {
      const tally = new BenchmarkTally({ ...MOON, combine });
      tally.add(60, 0);
      for (const error of [0, 100, 100, -100]) {
        tally.add(180, error);
      }
      return tally.score();
    };
    expect(fill('mean')).toMatchObject({
      n: 5,
      accurate: 0.625,
      soon: 0.25,
      late: 0.125,
    });
    expect(fill('pooled')).toMatchObject({
      n: 5,
      accurate: 0.4,
      soon: 0.4,
      late: 0.2,
    });
  });

  it('has no average without samples in every bucket', () => {
    const one = (combine: Benchmark['combine']) => {
      const tally = new BenchmarkTally({ ...MOON, combine });
      tally.add(60, 0);
      return tally.score();
    };
    expect(one('mean')).toMatchObject({ n: 1, accurate: null, soon: null });
    expect(one('mean').buckets[0].accurate).toBe(1);
    expect(one('pooled').accurate).toBe(1);
  });
});

describe('published benchmarks', () => {
  it.each(BENCHMARKS.map((b) => [b.id, b] as const))(
    '%s has ordered buckets, sources and text in every language',
    (_, b) => {
      b.buckets.forEach((bucket, i) => {
        expect(bucket.from).toBe(i ? b.buckets[i - 1].to : 0);
        expect(bucket.to).toBeGreaterThan(bucket.from);
        expect(bucket.later).toBeGreaterThanOrEqual(bucket.sooner);
      });
      expect(b.sources.length).toBeGreaterThan(0);
      for (const { url } of b.sources) {
        expect(new URL(url).protocol).toBe('https:');
      }
      for (const text of [b.summary, b.credit]) {
        expect(text.fr).toBeTruthy();
        expect(text.de).toBeTruthy();
      }
    }
  );
});

describe('benchmarks in a report', () => {
  // Stop C is reached at 10:25. In effect: 10:20 from 10:00, 10:24 from 10:10.
  const data = buildDataset([fixturePackage()]);
  const wide: Benchmark = {
    ...MOON,
    buckets: [
      { from: 0, to: 600, sooner: 0, later: 60 },
      { from: 600, to: 1200, sooner: 0, later: 60 },
    ],
  };

  it('scores the shared samples', () => {
    const report = score(data, { timeZone: 'UTC', benchmarks: [wide] });
    const p = report.benchmarks.moon.p;
    // 1 to 9 minutes ahead; then 10 to 15 at 60 s and 16 to 19 at 300 s.
    expect(p.buckets.map((b) => b.n)).toEqual([9, 10]);
    expect(p.buckets.map((b) => b.accurate)).toEqual([1, 0.6]);
    expect(p.accurate).toBeCloseTo(0.8, 12);
    expect(p.late).toBeCloseTo(0.2, 12);
    expect(p.soon).toBe(0);
  });

  it('follows the compared producers and the filter', () => {
    const pkg = fixturePackage();
    pkg.stop_time_predictions.push(...predictions([['10:20', '10:26']], 'q'));
    const both = buildDataset([pkg]);
    const at5 = { timeZone: 'UTC', benchmarks: [wide] };
    const report = score(both, at5);
    // q covers the last 5 minutes only.
    expect(report.benchmarks.moon.p.n).toBe(5);
    expect(report.benchmarks.moon.q.buckets[0]).toMatchObject({
      n: 5,
      soon: 1,
    });
    expect(score(both, { ...at5, producers: ['p'] }).benchmarks.moon.p.n).toBe(
      19
    );
    expect(
      score(both, { ...at5, filter: { stopIds: ['B'] } }).benchmarks.moon.p.n
    ).toBe(0);
  });

  it('scores the published ones unless told otherwise', () => {
    expect(Object.keys(score(data, { timeZone: 'UTC' }).benchmarks)).toEqual(
      BENCHMARKS.map((b) => b.id)
    );
  });

  it('counts a first stop by its departure', () => {
    const pkg = fixturePackage();
    pkg.stop_time_predictions = predictions([['09:50', '10:02']]).map((r) => ({
      ...r,
      scheduled_stop_sequence: '10',
      stop_id: 'A',
    }));
    const report = score(buildDataset([pkg]), {
      timeZone: 'UTC',
      benchmarks: [wide],
    });
    expect(at('10:02') - Date.parse(iso('09:50')) / 1000).toBe(720);
    expect(report.byDate[0].key).toBe(D);
    expect(report.benchmarks.moon.p.buckets.map((b) => b.n)).toEqual([9, 3]);
  });
});

describe('benchmark display', () => {
  afterEach(() => vi.unstubAllGlobals());
  const marks = [{ producer: 'p', label: 'P', color: '#000', dash: 0 }];

  it('shows a benchmark it has never heard of', () => {
    const list = [...BENCHMARKS, MOON];
    const report = score(buildDataset([fixturePackage()]), {
      timeZone: 'UTC',
      benchmarks: list,
    });
    const html = benchmarkSection(report, marks, 'moon', list);
    expect(html).toContain('data-benchmark="moon" aria-pressed="true"');
    expect(html).toContain('Moon &lt;landing&gt; score (Lunar Lab)');
    expect(html).toContain('href="https://example.org/moon?a=1&amp;b=2"');
    expect(html).toContain('0-2 min ahead');
    expect(html).toContain('45 s sooner to 1 min 15 s later');
    expect(html).not.toContain(BENCHMARKS[0].name + ' (');

    const guide = benchmarksPage(list).render();
    expect(guide).toContain('Landings &amp; tides.');
    expect(guide).toContain('1 min 15 s');
    expect(guide).toContain('By A. Crater.');
  });

  it('falls back to the first benchmark, and hides the choice of one', () => {
    const report = score(buildDataset([fixturePackage()]), {
      timeZone: 'UTC',
      benchmarks: [MOON],
    });
    const html = benchmarkSection(report, marks, 'gone', [MOON]);
    expect(html).toContain('Moon &lt;landing&gt; score');
    expect(html).not.toContain('data-benchmark=');
  });
});
