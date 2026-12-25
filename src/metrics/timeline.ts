/**
 * Local days, recorded spans and vehicle counts for the timeline. Times are
 * epoch seconds; days run from local midnight to the next in `zone`, so one is
 * 23 or 25 hours long when the clocks change.
 */

/** Recording gaps shorter than this are not shown, in seconds. */
export const GAP_MIN_S = 120;

/** How far past the loaded service days a fix may be to count, in seconds. */
const MAX_TAIL_S = 86_400;

/** A loaded service date and the local day it names, midnight to midnight. */
export interface TimelineDay {
  /** YYYY-MM-DD. */
  date: string;
  start: number;
  end: number;
  /** Share of the day covered by recorded spans, 0 to 1. */
  recorded: number;
}

/** Vehicles over a range of service days, on one axis. */
export interface TimelineRange {
  /**
   * From the first midnight to the last. Trips that run past the last one
   * extend it, without another day in `days`.
   */
  start: number;
  end: number;
  /** Distinct vehicles with a fix in each bin of `binS` from `start`. */
  counts: Uint16Array;
  binS: number;
  days: TimelineDay[];
  /** Unrecorded stretches of at least GAP_MIN_S. */
  gaps: [number, number][];
  /** The first and last fix, or the whole range without any. */
  first: number;
  last: number;
}

/** Offset of `zone` from UTC at `ms`, in ms. */
function zoneOffset(ms: number, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(ms));
  const n = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const local = Date.UTC(
    n('year'),
    n('month') - 1,
    n('day'),
    n('hour'),
    n('minute'),
    n('second')
  );
  return local - Math.floor(ms / 1000) * 1000;
}

/** Epoch seconds of `hour` o'clock on the local date `y-m-d` in `zone`. */
export function localTime(
  y: number,
  m: number,
  d: number,
  hour: number,
  zone: string
): number {
  const guess = Date.UTC(y, m - 1, d, hour);
  const first = guess - zoneOffset(guess, zone);
  return (guess - zoneOffset(first, zone)) / 1000;
}

/** Local midnight of the ISO date `date`, or of `plus` days later. */
export function midnight(date: string, zone: string, plus = 0): number {
  const [y, m, d] = date.split('-').map(Number);
  // Date.UTC rolls an overflowing day into the next month.
  return localTime(y, m, d + plus, 0, zone);
}

/** The ISO dates from `from` to `to`, both included. */
function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let ms = Date.parse(from); ms <= Date.parse(to); ms += 86_400_000) {
    out.push(new Date(ms).toISOString().slice(0, 10));
  }
  return out;
}

/** Gaps of at least GAP_MIN_S in [start, end] not covered by `spans`. */
export function unrecorded(
  spans: [number, number][],
  start: number,
  end: number
): [number, number][] {
  const gaps: [number, number][] = [];
  let at = start;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    if (a >= end) {
      break;
    }
    if (b <= at) {
      continue;
    }
    if (a - at >= GAP_MIN_S) {
      gaps.push([at, a]);
    }
    at = Math.max(at, b);
  }
  if (end - at >= GAP_MIN_S) {
    gaps.push([at, end]);
  }
  return gaps;
}

/** Seconds of [start, end] covered by `spans`, which may overlap. */
function coveredSeconds(
  spans: [number, number][],
  start: number,
  end: number
): number {
  let total = 0;
  let at = start;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const lo = Math.max(a, at);
    const hi = Math.min(b, end);
    if (hi > lo) {
      total += hi - lo;
      at = hi;
    }
  }
  return total;
}

/**
 * The timeline from the first to the last of the loaded service `dates`, which
 * are sorted; a day between them that is not there counts as unrecorded, and
 * without `spans` the others count as recorded. `t` is sorted; a fix's
 * vehicle is its vehicle id, else its trip; fixes with neither are not counted.
 */
export function timelineRange(
  t: Float64Array,
  vehicle: string[],
  trip: string[],
  spans: [number, number][],
  dates: string[],
  zone: string,
  binS: number
): TimelineRange {
  const loaded = new Set(dates);
  const days = dateRange(dates[0], dates[dates.length - 1]).map((date) => {
    const start = midnight(date, zone);
    return { date, start, end: midnight(date, zone, 1), recorded: 0 };
  });
  const start = days[0].start;
  const lastMidnight = days[days.length - 1].end;
  let lo = 0;
  while (lo < t.length && t[lo] < start) {
    lo++;
  }
  let hi = t.length;
  while (hi > lo && t[hi - 1] > lastMidnight + MAX_TAIL_S) {
    hi--;
  }
  const last = hi > lo ? t[hi - 1] : lastMidnight;
  const end =
    hi > lo && last >= lastMidnight
      ? start + Math.ceil((last + 1 - start) / binS) * binS
      : lastMidnight;

  // The package of the day before reaches into a day that is not there itself.
  let known: [number, number][] = spans.length ? spans : [[start, end]];
  for (const day of days) {
    if (!loaded.has(day.date)) {
      known = known.flatMap(([a, b]): [number, number][] => [
        [a, Math.min(b, day.start)],
        [Math.max(a, day.end), b],
      ]);
    }
  }
  known = known.filter(([a, b]) => b > a);

  const counts = new Uint16Array(Math.ceil((end - start) / binS));
  const lastBin = new Map<string, number>();
  for (let i = lo; i < hi; i++) {
    const key = vehicle[i] || trip[i];
    const bin = Math.floor((t[i] - start) / binS);
    if (key && lastBin.get(key) !== bin) {
      lastBin.set(key, bin);
      counts[bin]++;
    }
  }
  return {
    start,
    end,
    counts,
    binS,
    days: days.map((day) => ({
      ...day,
      recorded:
        coveredSeconds(known, day.start, day.end) / (day.end - day.start),
    })),
    gaps: unrecorded(known, start, end),
    first: hi > lo ? t[lo] : start,
    last,
  };
}

/** Bins joined in runs of `size`, each at the highest count of its run. */
export function joinBins(counts: Uint16Array, size: number): number[] {
  return Array.from({ length: Math.ceil(counts.length / size) }, (_, i) =>
    Math.max(...counts.subarray(i * size, (i + 1) * size))
  );
}

/** The lowest round axis top for `max` whose half is round and whole too. */
export function axisTop(max: number): number {
  for (let unit = 1; ; unit *= 10) {
    for (const step of [2, 4, 6, 8, 10]) {
      if (step * unit >= max) {
        return step * unit;
      }
    }
  }
}

/** The times in `day` at every `step` hours by the local clock. */
export function hourTicks(
  { date }: TimelineDay,
  zone: string,
  step: number
): { hour: number; time: number }[] {
  const [y, m, d] = date.split('-').map(Number);
  return Array.from({ length: 24 / step }, (_, i) => ({
    hour: i * step,
    time: localTime(y, m, d, i * step, zone),
  }));
}
