/**
 * Streams TIDES packages from the archive into a `DatasetBuilder`, one table
 * at a time, so no table is held whole.
 */

import { archiveUrl, dayPath } from '../archive-base';
import {
  TABLE_ORDER,
  type DatasetBuilder,
  type PredictionBuilder,
} from '../metrics/dataset';
import { streamCsv } from './csv';
import type { PackageMeta, Source } from './protocol';

interface DataPackage {
  name?: string;
  title?: string;
  resources?: { name?: string; path?: string }[];
  gtfs_zone?: { coverage?: PackageMeta['coverage']; gtfs?: string };
}

/** Opens a file of an archive day, or null when it is missing. */
async function openFile(
  { feed, date }: Source,
  path: string
): Promise<ReadableStream<Uint8Array> | null> {
  // Packages are served gzipped with Content-Encoding, so fetch decodes them.
  const res = await fetch(archiveUrl(dayPath(feed, date, path)));
  if (res.status === 404 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`${path}: HTTP ${res.status}`);
  }
  return res.body;
}

/**
 * Stream one archive day into `builder`. Null when the day has no package, in
 * which case the builder is not touched.
 */
export async function streamSource(
  source: Source,
  builder: DatasetBuilder
): Promise<PackageMeta | null> {
  const fallbackName = `${source.feed}-${source.date}`;
  const dpStream = await openFile(source, 'datapackage.json');
  if (!dpStream) {
    return null;
  }
  const dp: DataPackage = JSON.parse(await new Response(dpStream).text());
  const paths = new Map<string, string>();
  for (const r of dp.resources ?? []) {
    if (r.name && r.path) {
      paths.set(r.name, r.path);
    }
  }

  builder.beginPackage();
  let found = 0;
  for (const table of TABLE_ORDER) {
    const stream = await openFile(source, paths.get(table) ?? `${table}.csv`);
    if (!stream) {
      continue;
    }
    found++;
    const rows = await streamCsv(stream, (batch) => builder.rows(table, batch));
    console.log(`[Load] ${fallbackName} ${table}: ${rows} rows`);
  }
  builder.endPackage();
  if (found === 0) {
    throw new Error(`no TIDES tables in ${fallbackName}`);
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
  builder: PredictionBuilder
): Promise<void> {
  const path = `predictions/${encodeURIComponent(variant)}.csv`;
  const stream = await openFile(source, path);
  if (!stream) {
    throw new Error(`${source.date} ${path}: not found`);
  }
  await streamCsv(stream, (batch) => builder.add(batch, producer));
}
