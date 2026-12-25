/** `index.json` of rt-archive.gtfs.zone, written by gtfs-zone-rt-archive. */

import { readJson } from '../archive-file';

/** Predictions of one method variant, replayed over a day. */
export interface ArchiveVariant {
  /** The version of its method. */
  version: number;
  params_hash: string;
  rows: number;
  /** As transferred. */
  bytes: number;
}

export interface ArchiveDay {
  trips: number;
  /** Rows of the recorded predictions. */
  predictions: number;
  /** Share of the service day the feed was recorded. */
  coverage: number;
  /** By variant id; absent when none were replayed. */
  variants?: Record<string, ArchiveVariant>;
}

export interface ArchiveFeed {
  producer: string;
  dates: Record<string, ArchiveDay>;
}

export interface ArchiveIndex {
  generated?: string;
  feeds: Record<string, ArchiveFeed>;
}

let cached: Promise<ArchiveIndex> | null = null;

/** The index; a failure is not kept, so the next call reads it again. */
export function fetchArchiveIndex(): Promise<ArchiveIndex> {
  cached ??= readJson('index.json').then(
    (index) => index as ArchiveIndex,
    (err: unknown) => {
      cached = null;
      throw err;
    }
  );
  return cached;
}

/** Read the index anew next time, as the archive may have been rebuilt. */
export function forgetArchiveIndex(): void {
  cached = null;
}

/** The archive's dates for `feed` in [from, to], sorted. */
export function datesInRange(
  feed: ArchiveFeed,
  from: string,
  to: string
): string[] {
  return Object.keys(feed.dates)
    .filter((d) => d >= from && d <= to)
    .sort();
}

/** Days from `from` to `to` inclusive, or NaN for a malformed date. */
export function spanDays(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
}
