/** The line through a trip's stops, and where the schedule has it along that. */

import type { Trip } from './dataset';

const EARTH_M = 6371008.8;

/** Index of the last value <= `x` in sorted `values`, or -1. */
function lastAtOrBefore(values: number[], x: number): number {
  let lo = 0;
  let hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid] <= x) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo - 1;
}

interface Polyline {
  lat0: number;
  x: number[];
  y: number[];
  /** Distance along the line at each vertex. */
  cum: number[];
  /** Scheduled time leaving each vertex. */
  dep: number[];
  /** Scheduled time reaching each vertex. */
  arr: number[];
}

function toXY(lat: number, lon: number, lat0: number): [number, number] {
  const rad = Math.PI / 180;
  return [lon * rad * EARTH_M * Math.cos(lat0 * rad), lat * rad * EARTH_M];
}

/** The trip's stops in order as a line, with the schedule at each vertex. */
export function stopPolyline(
  trip: Trip,
  stops: Map<string, [number, number]>
): Polyline | null {
  const pts: { lat: number; lon: number; arr: number; dep: number }[] = [];
  for (const v of trip.visits) {
    const at = stops.get(v.stopId);
    const arr = v.schedArr ?? v.schedDep;
    const dep = v.schedDep ?? v.schedArr;
    if (at && arr !== null && dep !== null) {
      pts.push({ lat: at[0], lon: at[1], arr, dep });
    }
  }
  if (pts.length < 2) {
    return null;
  }
  const lat0 = pts[0].lat;
  const line: Polyline = { lat0, x: [], y: [], cum: [], dep: [], arr: [] };
  for (const p of pts) {
    const [x, y] = toXY(p.lat, p.lon, lat0);
    const n = line.x.length;
    const step = n === 0 ? 0 : Math.hypot(x - line.x[n - 1], y - line.y[n - 1]);
    line.cum.push(n === 0 ? 0 : line.cum[n - 1] + step);
    line.x.push(x);
    line.y.push(y);
    line.arr.push(p.arr);
    line.dep.push(p.dep);
  }
  return line;
}

/**
 * Distance along the line where the schedule has the vehicle at `time`: 0
 * before the first departure, the line length after the last arrival, and
 * the stop's distance while it dwells there.
 */
export function distAtSchedule(line: Polyline, time: number): number {
  const n = line.cum.length;
  const i = lastAtOrBefore(line.dep, time);
  if (i < 0) {
    return 0;
  }
  if (i >= n - 1 || time >= line.arr[i + 1]) {
    return line.cum[Math.min(i + 1, n - 1)];
  }
  const span = line.arr[i + 1] - line.dep[i];
  const f = span <= 0 ? 1 : (time - line.dep[i]) / span;
  return line.cum[i] + f * (line.cum[i + 1] - line.cum[i]);
}

/** [lat, lon] of the point `dist` along the line. */
export function pointAt(line: Polyline, dist: number): [number, number] {
  const n = line.cum.length;
  const d = Math.min(line.cum[n - 1], Math.max(0, dist));
  const i = Math.min(n - 2, Math.max(0, lastAtOrBefore(line.cum, d)));
  const span = line.cum[i + 1] - line.cum[i];
  const f = span === 0 ? 0 : (d - line.cum[i]) / span;
  const x = line.x[i] + f * (line.x[i + 1] - line.x[i]);
  const y = line.y[i] + f * (line.y[i + 1] - line.y[i]);
  const rad = Math.PI / 180;
  return [y / (rad * EARTH_M), x / (rad * EARTH_M * Math.cos(line.lat0 * rad))];
}

/** Builds each trip's line once and keeps it for later calls. */
export class LineCache {
  private lines = new Map<string, Polyline | null>();

  /** `stops` is stop_id to [lat, lon]. */
  constructor(private stops: Map<string, [number, number]>) {}

  get(trip: Trip): Polyline | null {
    let line = this.lines.get(trip.key);
    if (line === undefined) {
      line = stopPolyline(trip, this.stops);
      this.lines.set(trip.key, line);
    }
    return line;
  }
}
