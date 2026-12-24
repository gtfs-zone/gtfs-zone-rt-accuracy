/**
 * `methods.json` of the archive: what the published prediction methods say
 * about themselves, written by gtfs-zone-rt-delay-estimator. Everything in it
 * is data from outside: entries that do not fit are left out, and its text is
 * escaped where it is rendered.
 */

import { getLocale, type Locale } from 'gtfs-zone-web-common/i18n/index';
import { archiveUrl } from '../archive-base';

const SCHEMA_VERSION = 1;

type Text = Partial<Record<Locale, string>> & { en: string };

export interface MethodParam {
  name: string;
  unit: string | null;
  description: Text;
}

export interface Credit {
  project: string;
  authors: string;
  license: string;
  url: string;
  idea: string;
}

export interface Method {
  id: string;
  version: number;
  name: Text;
  summary: Text;
  needs: string[];
  params: MethodParam[];
  credits: Credit[];
}

export interface Variant {
  id: string;
  producer: string;
  method: Method;
  params: Record<string, unknown>;
  paramsHash: string;
}

export interface Manifest {
  methods: Method[];
  variants: Variant[];
}

/** `unsupported` holds the schema version of a manifest too new to read. */
export type ManifestResult =
  | { state: 'ok'; manifest: Manifest }
  | { state: 'missing' }
  | { state: 'unsupported'; version: string }
  | { state: 'failed'; reason: string };

type Json = Record<string, unknown>;

const object = (v: unknown): Json =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const string = (v: unknown): string => (typeof v === 'string' ? v : '');

function text(v: unknown): Text | null {
  const { en, fr, de } = object(v);
  return string(en)
    ? {
        en: string(en),
        fr: string(fr) || undefined,
        de: string(de) || undefined,
      }
    : null;
}

/** `value` in the page's language, else in English. */
export function localized(value: Text): string {
  return value[getLocale()] ?? value.en;
}

function parseMethod(id: string, raw: unknown): Method | null {
  const m = object(raw);
  const name = text(m.name);
  const summary = text(m.summary);
  const credits = list(m.credits).map((c): Credit => {
    const { project, authors, license, url, idea } = object(c);
    return {
      project: string(project),
      authors: string(authors),
      license: string(license),
      url: string(url),
      idea: string(idea),
    };
  });
  // A method that credits nobody breaks the contract, so it is not offered.
  if (
    !name ||
    !summary ||
    typeof m.version !== 'number' ||
    !credits.some((c) => c.project)
  ) {
    return null;
  }
  return {
    id,
    version: m.version,
    name,
    summary,
    credits,
    needs: list(m.needs).map(string).filter(Boolean),
    params: list(m.params).flatMap((raw): MethodParam[] => {
      const p = object(raw);
      const description = text(p.description);
      return string(p.name) && description
        ? [{ name: string(p.name), unit: string(p.unit) || null, description }]
        : [];
    }),
  };
}

export function parseManifest(raw: unknown): ManifestResult {
  const root = object(raw);
  if (root.schema_version !== SCHEMA_VERSION) {
    return { state: 'unsupported', version: String(root.schema_version) };
  }
  const methods = new Map<string, Method>();
  for (const [id, m] of Object.entries(object(root.methods))) {
    const method = parseMethod(id, m);
    if (method) {
      methods.set(id, method);
    } else {
      console.warn(`[Methods] left out method ${id}: incomplete`);
    }
  }
  const variants = list(root.variants).flatMap((raw): Variant[] => {
    const v = object(raw);
    const method = methods.get(string(v.method));
    const id = string(v.id);
    const producer = string(v.producer);
    const paramsHash = string(v.params_hash);
    if (!method || !id || !producer || !paramsHash) {
      console.warn(`[Methods] left out variant ${id}: incomplete`);
      return [];
    }
    return [{ id, producer, method, params: object(v.params), paramsHash }];
  });
  return {
    state: 'ok',
    manifest: { methods: [...methods.values()], variants },
  };
}

let cached: Promise<ManifestResult> | null = null;

/** The archive's manifest; never rejects, and a failure is tried again. */
export function fetchManifest(): Promise<ManifestResult> {
  cached ??= (async (): Promise<ManifestResult> => {
    try {
      const res = await fetch(archiveUrl('methods.json'));
      if (res.status === 404 || res.status === 403) {
        return { state: 'missing' };
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return parseManifest(await res.json());
    } catch (err) {
      cached = null;
      return { state: 'failed', reason: String((err as Error).message ?? err) };
    }
  })();
  return cached;
}
