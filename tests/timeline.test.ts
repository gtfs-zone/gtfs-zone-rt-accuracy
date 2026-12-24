import { describe, expect, it } from 'vitest';
import {
  axisTop,
  hourTicks,
  joinBins,
  midnight,
  timelineRange,
  unrecorded,
} from '../src/metrics/timeline';

const ZONE = 'Europe/Zurich';
const HOUR = 3600;
const s = (iso: string) => Date.parse(iso) / 1000;

describe('local days', () => {
  it('finds local midnight in the zone', () => {
    expect(midnight('2026-11-12', ZONE)).toBe(s('2026-11-11T23:00:00Z'));
    expect(midnight('2026-07-01', ZONE)).toBe(s('2026-06-30T22:00:00Z'));
    expect(midnight('2026-12-31', ZONE, 1)).toBe(s('2026-12-31T23:00:00Z'));
  });
});

describe('unrecorded', () => {
  it('returns the stretches no span covers, ignoring short ones', () => {
    expect(
      unrecorded(
        [
          [100, 1000],
          [1060, 2000],
          [3000, 4000],
          [9000, 9500],
        ],
        0,
        5000
      )
    ).toEqual([
      [2000, 3000],
      [4000, 5000],
    ]);
  });
});

describe('timelineRange', () => {
  const range = (
    fixes: [number, string][],
    dates: string[],
    spans: [number, number][] = []
  ) =>
    timelineRange(
      Float64Array.from(fixes, ([t]) => t),
      fixes.map(([, v]) => v),
      fixes.map(() => 'T9'),
      spans,
      dates,
      ZONE,
      300
    );
  const start = midnight('2026-11-12', ZONE);

  it('counts each vehicle once per bin over the whole range', () => {
    const r = range(
      [
        [start + 10, 'A'],
        [start + 20, 'A'],
        [start + 30, 'B'],
        [start + 400, 'A'],
        [start + 24 * HOUR + 5, ''],
      ],
      ['2026-11-12', '2026-11-13']
    );
    expect(r.counts.length).toBe(2 * 288);
    expect([...r.counts.slice(0, 2)]).toEqual([2, 1]);
    // A fix without a vehicle id counts as its trip.
    expect(r.counts[288]).toBe(1);
    expect([r.first, r.last]).toEqual([start + 10, start + 24 * HOUR + 5]);
  });

  it('extends past midnight for late trips, without another day', () => {
    const late = start + 25.5 * HOUR;
    const r = range(
      [
        [start + 60, 'A'],
        [late, 'A'],
        [start + 90 * HOUR, 'A'],
      ],
      ['2026-11-12', '2026-11-12']
    );
    expect(r.days.map((d) => d.date)).toEqual(['2026-11-12']);
    expect(r.end).toBe(late + 300);
    // A fix days off the range does not stretch it.
    expect(r.last).toBe(late);
  });

  it('counts a day missing from the archive as unrecorded', () => {
    // The first day's package says it was recorded into the second.
    const spans: [number, number][] = [
      [start, start + 40 * HOUR],
      [start + 48 * HOUR, start + 60 * HOUR],
    ];
    const r = range([], ['2026-11-12', '2026-11-14'], spans);
    expect(r.days.map((d) => [d.date, d.recorded])).toEqual([
      ['2026-11-12', 1],
      ['2026-11-13', 0],
      ['2026-11-14', 0.5],
    ]);
    expect(r.gaps).toEqual([
      [start + 24 * HOUR, start + 48 * HOUR],
      [start + 60 * HOUR, start + 72 * HOUR],
    ]);
    expect([r.first, r.last]).toEqual([r.start, r.end]);
  });

  it('gives clock-change days their 23 and 25 hours', () => {
    const spring = range([], ['2026-03-28', '2026-03-30']);
    expect(spring.days.map((d) => (d.end - d.start) / HOUR)).toEqual([
      24, 23, 24,
    ]);
    const autumn = range([], ['2026-10-25', '2026-10-25']);
    expect(autumn.counts.length).toBe(25 * 12);
    // Hours follow the local clock, so 06:00 is 5 h after midnight in spring.
    expect(
      hourTicks(spring.days[1], ZONE, 6).map(
        (h) => (h.time - spring.days[1].start) / HOUR
      )
    ).toEqual([0, 5, 11, 17]);
  });
});

describe('axis', () => {
  it('has a round top with a round half', () => {
    expect([0, 1, 3, 9, 11, 41, 83, 120, 1234].map(axisTop)).toEqual([
      2, 2, 4, 10, 20, 60, 100, 200, 2000,
    ]);
  });

  it('joins bins by their highest count', () => {
    expect(joinBins(Uint16Array.of(1, 5, 2, 0, 7), 2)).toEqual([5, 2, 7]);
    expect(joinBins(Uint16Array.of(1, 5), 1)).toEqual([1, 5]);
  });
});
