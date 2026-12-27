/** Messages between the page and `accuracy.worker.ts`. */

import type { Problem } from '../archive-file';
import type { Ghost } from '../metrics/ghosts';
import type { CurveOptions, CurveResult } from '../metrics/curve';
import type { Report, ScoreFilter } from '../metrics/score';
import type { TimelineRange } from '../metrics/timeline';
import type { FrameVehicle } from '../metrics/vehicles';

/** A feed's day in the archive: its package, or a variant's predictions. */
export interface Source {
  feed: string;
  date: string;
  /** Rows the index counts, to notice a file that was cut short. */
  trips?: number;
  predictions?: number;
}

/** What became of a file that could not be read. */
export interface FileFailure {
  path: string;
  problem: Problem;
  status?: number;
}

export interface CoverageInterval {
  start: string;
  end: string;
}

export interface PackageMeta {
  name: string;
  title: string;
  /** UTC intervals the feed was recorded, from `gtfs_zone.coverage`. */
  coverage: CoverageInterval[];
  /** The GTFS snapshot the package was built against. */
  gtfs: string | null;
}

export type RequestBody =
  | { type: 'load'; packages: Source[] }
  | {
      /** Read a method variant's predictions into the loaded dataset. */
      type: 'add';
      producer: string;
      variant: string;
      packages: Source[];
    }
  /** Forget producers read with `add`. */
  | { type: 'drop'; producers: string[] }
  /** [stop_id, lat, lon] of the GTFS; without them there are no ghosts. */
  | { type: 'stops'; stops: [string, number, number][] }
  | {
      type: 'score';
      /** The producers to compare. */
      producers: string[];
      timeZone: string;
      filter?: ScoreFilter;
    }
  | { type: 'fit'; options: CurveOptions }
  | {
      /** The vehicles at `time`, and the ghosts of `producers` around them. */
      type: 'frame';
      time: number;
      producers: string[];
      /** Seconds a fix stays current. */
      maxAge: number;
      filter?: ScoreFilter;
    }
  | {
      type: 'timeline';
      /** The loaded service dates, sorted. */
      dates: string[];
      timeZone: string;
      binS: number;
    };

/** Every request carries an id that its responses echo. */
export type Request = RequestBody & { id: number };

export type ResponseBody =
  | {
      type: 'progress';
      done: number;
      total: number;
      /** Set while a file is tried again. */
      retry?: { path: string; attempt: number };
    }
  | {
      type: 'loaded';
      metas: PackageMeta[];
      /** The producers recorded in the packages. */
      recorded: string[];
    }
  | { type: 'done' }
  | { type: 'report'; report: Report }
  | { type: 'curve'; result: CurveResult }
  | { type: 'frame'; vehicles: FrameVehicle[]; ghosts: Ghost[] }
  | { type: 'timeline'; range: TimelineRange }
  | { type: 'error'; message: string; file?: FileFailure };

export type Response = ResponseBody & { id: number };
