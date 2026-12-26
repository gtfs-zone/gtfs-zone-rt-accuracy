/**
 * The producers a range of archive days can be scored for: those recorded in
 * its packages, and the published variants of prediction methods. No method is
 * known by name here; they come from the index and the manifest.
 */

import type { ArchiveDay } from './archive-index';
import { localized } from '../i18n/text';
import type { Manifest, Variant } from './methods-manifest';

/** One build of a variant, and on how many days of the range it ran. */
export interface VariantBuild {
  version: number;
  paramsHash: string;
  days: number;
  /** Whether the manifest describes this version and these params. */
  current: boolean;
}

export interface ProducerOption {
  /** Its name on prediction rows. */
  producer: string;
  label: string;
  summary: string | null;
  /** Null for a recorded producer. */
  variant: string | null;
  /** What the manifest says about it; null for a recorded producer. */
  published: Variant | null;
  /** Days of the range with predictions; empty for a recorded producer. */
  dates: string[];
  /** Those of `dates` replayed as `published` describes. */
  currentDates: string[];
  /** Prediction rows over `dates`, and of each. */
  rows: number;
  rowsByDate: Record<string, number>;
  /** The most used first. */
  builds: VariantBuild[];
}

/** Whether some days were not replayed with the version described. */
export function hasOldBuilds({ builds }: ProducerOption): boolean {
  return builds.some((b) => !b.current);
}

/**
 * The manifest's variants over `dates` of `days`. The index can still list
 * variants that were withdrawn from the manifest; those are not offered.
 */
export function variantOptions(
  days: Record<string, ArchiveDay>,
  dates: string[],
  manifest: Manifest | null
): ProducerOption[] {
  const variants = manifest?.variants ?? [];
  return variants.map((v) => {
    const name = localized(v.method.name);
    const siblings = variants.filter((o) => o.method === v.method);
    const replayed = dates.filter((d) => days[d]?.variants?.[v.id]);
    const builds = new Map<string, VariantBuild>();
    const rowsByDate: Record<string, number> = {};
    const currentDates: string[] = [];
    let rows = 0;
    for (const d of replayed) {
      const entry = days[d].variants![v.id];
      rows += entry.rows;
      rowsByDate[d] = entry.rows;
      const key = `${entry.version}|${entry.params_hash}`;
      const build = builds.get(key) ?? {
        version: entry.version,
        paramsHash: entry.params_hash,
        days: 0,
        current:
          entry.version === v.method.version &&
          entry.params_hash === v.paramsHash,
      };
      build.days++;
      if (build.current) {
        currentDates.push(d);
      }
      builds.set(key, build);
    }
    return {
      variant: v.id,
      producer: v.producer,
      label: siblings.length > 1 ? `${name} (${v.id})` : name,
      summary: localized(v.method.summary),
      published: v,
      dates: replayed,
      currentDates,
      rows,
      rowsByDate,
      builds: [...builds.values()].sort((a, b) => b.days - a.days),
    };
  });
}

export function recordedOption(producer: string): ProducerOption {
  return {
    producer,
    label: producer,
    summary: null,
    variant: null,
    published: null,
    dates: [],
    currentDates: [],
    rows: 0,
    rowsByDate: {},
    builds: [],
  };
}
