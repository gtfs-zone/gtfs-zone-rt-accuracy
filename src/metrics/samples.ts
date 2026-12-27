/**
 * The moments predictions are judged at: every full minute before a stop
 * visit's actual time, back to 3 h. The grid depends on the actual time alone,
 * so everything that walks it sees the same samples.
 */

import type { PredictionTable, Visit } from './dataset';

export const SAMPLE_STEP = 60;
/** Samples per visit; number `k` is `k` steps before the actual time. */
export const SAMPLES = 180;

/** What a visit is judged by: its arrival, else its departure. */
export function actualTime(visit: Visit): number | null {
  return visit.actArr ?? visit.actDep;
}

/** One producer's prediction in effect as time moves forward over a visit. */
export class InEffect {
  has = false;
  /** Whether only the event that was not observed is predicted. */
  swapped = false;
  /** The predicted time, for the observed event if there is one. */
  value = NaN;
  /** When the prediction in effect was made. */
  madeAt = NaN;
  private next = 0;
  /** When the row `next` takes effect; most steps are over at this check. */
  private nextAt = Infinity;
  private end = 0;
  private arrival = false;

  constructor(private table: PredictionTable | undefined) {}

  /** Start on visit number `g`. */
  open(g: number, visit: Visit): void {
    this.next = this.table?.start[g] ?? 0;
    this.end = this.table?.start[g + 1] ?? 0;
    this.arrival = visit.actArr !== null;
    this.nextAt = this.next < this.end ? this.table!.ts[this.next] : Infinity;
    this.has = false;
  }

  /** Take in the rows made up to `s`, which must not go back in time. */
  advance(s: number): void {
    if (s >= this.nextAt) {
      this.take(s);
    }
  }

  private take(s: number): void {
    const table = this.table!;
    const { end } = this;
    let i = this.next;
    while (i < end && table.ts[i] <= s) {
      i++;
    }
    this.next = i;
    this.nextAt = i < end ? table.ts[i] : Infinity;
    const arr = table.arr[i - 1];
    const dep = table.dep[i - 1];
    const own = this.arrival ? arr : dep;
    this.swapped = Number.isNaN(own);
    this.value = this.swapped ? (this.arrival ? dep : arr) : own;
    this.madeAt = table.ts[i - 1];
    this.has = !Number.isNaN(this.value);
  }
}
