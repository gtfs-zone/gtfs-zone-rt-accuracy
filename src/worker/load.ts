/**
 * Streams TIDES packages from the archive into a `DatasetBuilder`, one table
 * at a time, so no table is held whole.
 */

import { dayPath } from '../archive-base';
import {
  FileError,
  readFile,
  readJson,
  RETRY,
  type RetryOptions,
} from '../archive-file';
import {
  TABLE_ORDER,
  type DatasetBuilder,
  type PredictionBuilder,
  type Row,
  type TableName,
} from '../metrics/dataset';
import { CutShort, streamCsv } from './csv';
import type { PackageMeta, Source } from './protocol';

interface DataPackage {
  name?: string;
  title?: string;
  resources?: { name?: string; path?: string }[];
  gtfs_zone?: { coverage?: PackageMeta['coverage']; gtfs?: string };
}

/** Told of each further try at a file of an archive day. */
export type OnRetry = (path: string, attempt: number) => void;

/**
 * Streams a CSV into `onRows`, each row once however many tries it takes.
 * Fewer than `expected` rows means it was cut short between two rows.
 */
export async function readCsv(
  path: string,
  onRows: (rows: Row[]) => void,
  expected = 0,
  options: RetryOptions = RETRY
): Promise<number> {
  /** Rows handed on by the tries so far. */
  let taken = 0;
  let version: string | null = null;
  return readFile(
    path,
    async ({ body, etag }) => {
      if (taken && etag !== version) {
        await body.cancel().catch(() => {});
        throw new FileError(path, 'changed');
      }
      version = etag;
      let seen = 0;
      try {
        await streamCsv(body, (batch) => {
          const skip = Math.max(0, taken - seen);
          seen += batch.length;
          if (skip < batch.length) {
            onRows(skip ? batch.slice(skip) : batch);
            taken = seen;
          }
        });
      } catch (err) {
        throw err instanceof CutShort ? new FileError(path, 'incomplete') : err;
      }
      if (seen < Math.max(expected, taken)) {
        throw new FileError(path, 'incomplete');
      }
      return seen;
    },
    options
  );
}

/**
 * Stream one archive day into `builder`. Throws a `FileError` when any part of
 * it is missing or cut short, so that no range is scored in part unnoticed.
 */
export async function streamSource(
  source: Source,
  builder: DatasetBuilder,
  onRetry: OnRetry
): Promise<PackageMeta> {
  const pathOf = (file: string) => dayPath(source.feed, source.date, file);
  const optionsFor = (path: string): RetryOptions => ({
    ...RETRY,
    onRetry: (attempt) => onRetry(path, attempt),
  });
  const fallbackName = `${source.feed}-${source.date}`;
  const dpPath = pathOf('datapackage.json');
  const dp = (await readJson(dpPath, optionsFor(dpPath))) as DataPackage;
  const paths = new Map<string, string>();
  for (const r of dp.resources ?? []) {
    if (r.name && r.path) {
      paths.set(r.name, r.path);
    }
  }

  const expected: Partial<Record<TableName, number>> = {
    trips_performed: source.trips,
    stop_time_predictions: source.predictions,
  };
  builder.beginPackage();
  let found = 0;
  for (const table of TABLE_ORDER) {
    const path = pathOf(paths.get(table) ?? `${table}.csv`);
    try {
      const rows = await readCsv(
        path,
        (batch) => builder.rows(table, batch),
        expected[table],
        optionsFor(path)
      );
      found++;
      console.log(`[Load] ${fallbackName} ${table}: ${rows} rows`);
    } catch (err) {
      // A package may leave a table out, but not one it lists or counts.
      const left =
        err instanceof FileError &&
        err.problem === 'missing' &&
        !paths.has(table) &&
        !expected[table];
      if (!left) {
        throw err;
      }
    }
  }
  builder.endPackage();
  if (found === 0) {
    throw new FileError(pathOf(`${TABLE_ORDER[0]}.csv`), 'missing');
  }
  return {
    name: dp.name ?? fallbackName,
    title: dp.title ?? dp.name ?? fallbackName,
    coverage: dp.gtfs_zone?.coverage ?? [],
    gtfs: dp.gtfs_zone?.gtfs ?? null,
  };
}

/** Stream one day's predictions of a method variant into `builder`. */
export async function streamVariant(
  source: Source,
  variant: string,
  producer: string,
  builder: PredictionBuilder,
  onRetry: OnRetry
): Promise<void> {
  const path = dayPath(
    source.feed,
    source.date,
    `predictions/${encodeURIComponent(variant)}.csv`
  );
  await readCsv(
    path,
    (batch) => builder.add(batch, producer),
    source.predictions,
    { ...RETRY, onRetry: (attempt) => onRetry(path, attempt) }
  );
}
