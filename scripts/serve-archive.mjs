#!/usr/bin/env node
/**
 * Serves a gtfs-zone-rt-replay `--out` directory as an archive for a dev
 * server, with the index.json that the replay does not write:
 *
 *   pnpm serve-archive ../gtfs-zone-rt-delay-estimator/out
 *   VITE_ARCHIVE_BASE=http://localhost:8091 pnpm dev
 *
 * The index is built on start, so restart this after another replay.
 */

import {
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import process from 'node:process';
import { createGzip } from 'node:zlib';

const PORT = Number(process.env.PORT ?? 8091);
const root = resolve(process.argv[2] ?? 'out');
const TYPES = { '.json': 'application/json', '.csv': 'text/csv' };

/** Data rows of a CSV without line breaks in its cells. */
async function countRows(path) {
  let lines = 0;
  if (existsSync(path)) {
    for await (const chunk of createReadStream(path)) {
      for (const byte of chunk) {
        lines += byte === 10 ? 1 : 0;
      }
    }
  }
  return Math.max(0, lines - 1);
}

const list = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);

async function buildIndex() {
  const path = join(root, 'methods.json');
  const manifest = existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8'))
    : { methods: {}, variants: [] };
  const feeds = {};
  for (const feed of list(join(root, 'tides'))) {
    const dates = {};
    for (const date of list(join(root, 'tides', feed))) {
      const dir = join(root, 'tides', feed, date);
      const variants = {};
      for (const v of manifest.variants) {
        const file = join(dir, 'predictions', `${v.id}.csv`);
        if (existsSync(file)) {
          variants[v.id] = {
            version: manifest.methods[v.method].version,
            params_hash: v.params_hash,
            rows: await countRows(file),
            bytes: 0,
          };
        }
      }
      // Days fetched only as history have no variants and are left out.
      if (Object.keys(variants).length) {
        dates[date] = {
          trips: await countRows(join(dir, 'trips_performed.csv')),
          predictions: await countRows(join(dir, 'stop_time_predictions.csv')),
          coverage: 1,
          variants,
        };
      }
    }
    if (Object.keys(dates).length) {
      feeds[feed] = { producer: 'replay', dates };
    }
  }
  return JSON.stringify({ feeds });
}

const index = await buildIndex();

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  let path;
  try {
    path = resolve(
      root,
      `.${decodeURIComponent(new URL(req.url, 'http://x').pathname)}`
    );
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (path === join(root, 'index.json')) {
    res.setHeader('Content-Type', 'application/json');
    res.end(index);
    return;
  }
  const type = TYPES[extname(path)];
  if (!path.startsWith(root + sep) || !existsSync(path) || !extname(path)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', type ?? 'application/octet-stream');
  if (type) {
    res.setHeader('Content-Encoding', 'gzip');
    createReadStream(path)
      .pipe(createGzip({ level: 1 }))
      .pipe(res);
  } else {
    createReadStream(path).pipe(res);
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`${root} on http://localhost:${PORT}`);
});
