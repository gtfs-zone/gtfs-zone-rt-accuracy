/**
 * Loads TIDES packages and scores them off the main thread. A `load` keeps
 * the joined dataset, `add` and `drop` change which method variants it has
 * predictions of, and each `score` and `fit` reuses it. The fixes stay here: the page
 * asks for the vehicles at a time (`frame`) and the timeline bins (`timeline`)
 * instead of holding them.
 */

import { FileError } from '../archive-file';
import { fitCurve } from '../metrics/curve';
import {
  DatasetBuilder,
  PredictionBuilder,
  type Dataset,
} from '../metrics/dataset';
import { ghostsAt } from '../metrics/ghosts';
import { LineCache } from '../metrics/polyline';
import { score } from '../metrics/score';
import { streamSource, streamVariant } from './load';
import { timelineRange } from '../metrics/timeline';
import { vehiclesAt } from '../metrics/vehicles';
import type { PackageMeta, Request, ResponseBody } from './protocol';

let dataset: Dataset | null = null;
/** Trip lines for the ghosts; null until the stops are known. */
let lines: LineCache | null = null;
/** Recorded coverage of the loaded packages, as epoch-second intervals. */
let spans: [number, number][] = [];

function post(id: number, msg: ResponseBody, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage({ ...msg, id }, transfer);
}

async function load(req: Extract<Request, { type: 'load' }>): Promise<void> {
  const id = req.id;
  const total = req.packages.length;
  let done = 0;
  dataset = null;
  lines = null;
  const builder = new DatasetBuilder();
  // One package at a time: its rows are folded in and dropped before the
  // next one is read.
  const metas: PackageMeta[] = [];
  for (const source of req.packages) {
    metas.push(
      await streamSource(source, builder, (path, attempt) =>
        post(id, { type: 'progress', done, total, retry: { path, attempt } })
      )
    );
    post(id, { type: 'progress', done: ++done, total });
  }
  dataset = builder.finish();
  spans = metas.flatMap((m) =>
    m.coverage.map(
      (c) =>
        [Date.parse(c.start) / 1000, Date.parse(c.end) / 1000] as [
          number,
          number,
        ]
    )
  );
  post(id, { type: 'loaded', metas, recorded: dataset.recorded });
}

function timelineRequest(
  data: Dataset,
  req: Extract<Request, { type: 'timeline' }>
) {
  const f = data.fixes;
  const str = (col: Int32Array) => Array.from(col, (i) => f.strings[i]);
  const range = timelineRange(
    f.t,
    str(f.vehicle),
    str(f.trip),
    spans,
    req.dates,
    req.timeZone,
    req.binS
  );
  post(req.id, { type: 'timeline', range });
}

async function add(
  data: Dataset,
  req: Extract<Request, { type: 'add' }>
): Promise<void> {
  const builder = new PredictionBuilder(data.performed);
  const total = req.packages.length;
  for (const [i, source] of req.packages.entries()) {
    await streamVariant(
      source,
      req.variant,
      req.producer,
      builder,
      (path, attempt) =>
        post(req.id, {
          type: 'progress',
          done: i,
          total,
          retry: { path, attempt },
        })
    );
    post(req.id, { type: 'progress', done: i + 1, total });
  }
  for (const [producer, table] of builder.finish(data)) {
    data.predictions.set(producer, table);
  }
  post(req.id, { type: 'done' });
}

self.onmessage = async (e: MessageEvent<Request>) => {
  const req = e.data;
  try {
    if (req.type === 'load') {
      await load(req);
    } else if (!dataset) {
      throw new Error('nothing loaded');
    } else if (req.type === 'score') {
      post(req.id, { type: 'report', report: score(dataset, req) });
    } else if (req.type === 'fit') {
      post(req.id, { type: 'curve', result: fitCurve(dataset, req.options) });
    } else if (req.type === 'add') {
      await add(dataset, req);
    } else if (req.type === 'drop') {
      req.producers.forEach((p) => dataset?.predictions.delete(p));
      post(req.id, { type: 'done' });
    } else if (req.type === 'stops') {
      lines = new LineCache(
        new Map(req.stops.map(([id, lat, lon]) => [id, [lat, lon]]))
      );
      post(req.id, { type: 'done' });
    } else if (req.type === 'timeline') {
      timelineRequest(dataset, req);
    } else {
      post(req.id, {
        type: 'frame',
        vehicles: vehiclesAt(dataset, req.time, req.maxAge),
        ghosts: lines
          ? ghostsAt(
              dataset,
              lines,
              req.time,
              req.producers,
              req.maxAge,
              req.filter
            )
          : [],
      });
    }
  } catch (err) {
    post(req.id, {
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
      file:
        err instanceof FileError
          ? { path: err.path, problem: err.problem, status: err.status }
          : undefined,
    });
  }
};
