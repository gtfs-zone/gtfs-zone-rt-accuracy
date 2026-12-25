/**
 * Where each producer thinks a vehicle is: the point on the trip's stop
 * polyline whose scheduled time is `time - delay`, with `delay` the
 * producer's delay at the trip's next stop.
 */

import type { Dataset, PredictionTable, Trip } from './dataset';
import { distAtSchedule, pointAt, type LineCache } from './polyline';
import { tripMatches, type ScoreFilter } from './score';

export interface Ghost {
  /** vehicle_id of the trip's latest fix, or '' when absent. */
  vehicleKey: string;
  tripKey: string;
  producer: string;
  lat: number;
  lon: number;
  /** The vehicle's real position. */
  fromLat: number;
  fromLon: number;
}

/** Index into `fixByTrip` of trip `n`'s last fix at or before `time`, or -1. */
function lastFix(data: Dataset, n: number, time: number): number {
  const t = data.fixes.t;
  const by = data.fixByTrip;
  const first = data.fixStart[n];
  let lo = first;
  let hi = data.fixStart[n + 1];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[by[mid]] <= time) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo - 1 < first ? -1 : lo - 1;
}

/** Index of the first visit not yet reached at `time`, or -1 when done. */
function nextVisit(trip: Trip, time: number): number {
  let last = -1;
  trip.visits.forEach((v, i) => {
    const actual = v.actArr ?? v.actDep;
    if (actual !== null && actual <= time) {
      last = i;
    }
  });
  return last + 1 < trip.visits.length ? last + 1 : -1;
}

/** The delay `table` gives at visit `v` of trip `n`, as known at `time`. */
function delayAt(
  table: PredictionTable,
  trip: Trip,
  n: number,
  data: Dataset,
  time: number,
  v: number
): number | null {
  const g = data.visitStart[n] + v;
  let i = table.start[g + 1] - 1;
  while (i >= table.start[g] && table.ts[i] > time) {
    i--;
  }
  if (i < table.start[g]) {
    return null;
  }
  const visit = trip.visits[v];
  const sched = visit.schedArr ?? visit.schedDep;
  const value = Number.isNaN(table.arr[i]) ? table.dep[i] : table.arr[i];
  return Number.isNaN(value) || sched === null ? null : value - sched;
}

/** Ghosts of every trip with a fix in (time - maxAge, time]. */
export function ghostsAt(
  data: Dataset,
  lines: LineCache,
  time: number,
  producers: string[],
  maxAge: number,
  filter?: ScoreFilter
): Ghost[] {
  const out: Ghost[] = [];
  if (producers.length === 0) {
    return out;
  }
  const f = data.fixes;
  for (const n of data.fixTrips) {
    const k = lastFix(data, n, time);
    if (k < 0) {
      continue;
    }
    const i = data.fixByTrip[k];
    if (time - f.t[i] >= maxAge) {
      continue;
    }
    const trip = data.tripList[n];
    if (!tripMatches(trip, filter)) {
      continue;
    }
    const line = lines.get(trip);
    const v = nextVisit(trip, time);
    if (!line || v < 0) {
      continue;
    }
    for (const producer of producers) {
      const table = data.predictions.get(producer);
      const delay = table && delayAt(table, trip, n, data, time, v);
      if (delay === null || delay === undefined) {
        continue;
      }
      const [lat, lon] = pointAt(line, distAtSchedule(line, time - delay));
      out.push({
        vehicleKey: f.strings[f.vehicle[i]],
        tripKey: trip.key,
        producer,
        lat,
        lon,
        fromLat: f.lat[i],
        fromLon: f.lon[i],
      });
    }
  }
  return out;
}
