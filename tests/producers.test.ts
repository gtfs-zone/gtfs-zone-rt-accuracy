import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArchiveDay } from '../src/modules/archive-index';
import { hashFor, readHash } from '../src/modules/hash-state';
import { parseManifest } from '../src/modules/methods-manifest';
import { manifestNote, methodsPage } from '../src/modules/methods-page';
import { ProducerSlots, slotStyle } from '../src/modules/producer-colors';
import { hasOldBuilds, variantOptions } from '../src/modules/producer-options';

const text = (en: string) => ({ en, fr: `${en} fr`, de: `${en} de` });

/** A manifest with a method and ids that appear nowhere in the app. */
function raw() {
  return {
    schema_version: 1,
    generator: { name: 'x', version: '1' },
    methods: {
      moonphase: {
        version: 3,
        name: text('Moon phase'),
        summary: text('Adds <b>the tide</b>.'),
        needs: ['fixes', 'moon'],
        params: [
          {
            name: 'pull',
            type: 'number',
            default: 2,
            unit: 's',
            description: text('Seconds per phase.'),
          },
        ],
        credits: [
          {
            project: 'Lunar <Lab>',
            authors: 'A. Crater',
            license: 'MIT',
            url: 'https://example.org/lab?a=1&b=2',
            idea: 'Tides.',
          },
          {
            project: 'Dark side',
            authors: '',
            license: '',
            url: 'javascript:alert(1)',
            idea: '',
          },
        ],
      },
    },
    variants: [
      {
        id: 'moonphase',
        producer: 'gtfs.zone/moonphase',
        method: 'moonphase',
        params: { pull: 2 },
        params_hash: 'aaaaaaaa',
      },
    ],
  };
}

function manifest(json: unknown = raw()) {
  const result = parseManifest(json);
  if (result.state !== 'ok') {
    throw new Error(result.state);
  }
  return result.manifest;
}

const day = (variants?: ArchiveDay['variants']): ArchiveDay => ({
  trips: 1,
  predictions: 10,
  coverage: 1,
  variants,
});
const built = (version: number, params_hash: string) => ({
  version,
  params_hash,
  rows: 100,
  bytes: 1000,
});

describe('manifest', () => {
  it('refuses a schema version it does not know', () => {
    const result = parseManifest({ ...raw(), schema_version: 2 });
    expect(result).toEqual({ state: 'unsupported', version: '2' });
    expect(manifestNote(result)).toContain('format 2');
    expect(parseManifest('nonsense').state).toBe('unsupported');
  });

  it('leaves out what is incomplete and keeps the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const json = raw();
    const uncredited = { ...json.methods.moonphase, credits: [] };
    const { methods, variants } = manifest({
      ...json,
      methods: { ...json.methods, other: uncredited },
      variants: [...json.variants, { id: 'other', method: 'other' }, null],
    });
    expect(methods.map((m) => m.id)).toEqual(['moonphase']);
    expect(variants.map((v) => v.id)).toEqual(['moonphase']);
    warn.mockRestore();
  });

  it('writes the page from the manifest, escaped, linking only https', () => {
    const result = { state: 'ok' as const, manifest: manifest() };
    const html = methodsPage(() => result).render();
    expect(html).toContain('Moon phase');
    expect(html).toContain('Adds &lt;b&gt;the tide&lt;/b&gt;.');
    expect(html).toContain('Lunar &lt;Lab&gt;</a> (A. Crater, MIT)');
    expect(html).toContain('href="https://example.org/lab?a=1&amp;b=2"');
    expect(html).toContain('<li>Dark side</li>');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('2 s');
  });
});

describe('variant options', () => {
  const dates = ['2026-01-01', '2026-01-02', '2026-01-03'];

  it('counts the days, rows and builds of the range', () => {
    const days = {
      '2026-01-01': day({ moonphase: built(3, 'aaaaaaaa') }),
      '2026-01-02': day(),
      '2026-01-03': day({ moonphase: built(3, 'bbbbbbbb') }),
      '2026-01-04': day({ moonphase: built(4, 'bbbbbbbb') }),
    };
    const [o] = variantOptions(days, dates, manifest());
    expect(o.label).toBe('Moon phase');
    expect(o.dates).toEqual(['2026-01-01', '2026-01-03']);
    expect(o.rows).toBe(200);
    // Same version, other params: still not one method's scores.
    expect(o.builds).toEqual([
      { version: 3, paramsHash: 'aaaaaaaa', days: 1, current: true },
      { version: 3, paramsHash: 'bbbbbbbb', days: 1, current: false },
    ]);
    expect(hasOldBuilds(o)).toBe(true);
  });

  it('marks days all replayed with an older version, and keeps them', () => {
    const old = { '2026-01-01': day({ moonphase: built(2, 'aaaaaaaa') }) };
    const [o] = variantOptions(old, dates, manifest());
    expect(o.dates).toEqual(['2026-01-01']);
    expect(o.builds.map((b) => b.current)).toEqual([false]);
    expect(hasOldBuilds(o)).toBe(true);
    const now = { '2026-01-01': day({ moonphase: built(3, 'aaaaaaaa') }) };
    expect(hasOldBuilds(variantOptions(now, dates, manifest())[0])).toBe(false);
  });

  it('offers only the variants the manifest lists', () => {
    const days = {
      '2026-01-01': day({
        withdrawn: built(1, 'cccccccc'),
        moonphase: built(3, 'aaaaaaaa'),
      }),
    };
    expect(
      variantOptions(days, dates, manifest()).map((o) => o.variant)
    ).toEqual(['moonphase']);
    expect(variantOptions(days, dates, null)).toEqual([]);
  });

  it('tells variants of one method apart', () => {
    const json = raw();
    const more = manifest({
      ...json,
      variants: [
        ...json.variants,
        {
          ...json.variants[0],
          id: 'moonphase-fast',
          producer: 'gtfs.zone/moonphase-fast',
        },
      ],
    });
    expect(variantOptions({}, dates, more).map((o) => o.label)).toEqual([
      'Moon phase (moonphase)',
      'Moon phase (moonphase-fast)',
    ]);
  });
});

describe('colors', () => {
  it('keeps a slot while ticked and reuses the first free one', () => {
    const slots = new ProducerSlots();
    slots.assign(['a', 'b', 'c']);
    slots.assign(['c', 'a']);
    expect([slots.get('a'), slots.get('c')]).toEqual([0, 2]);
    slots.assign(['c', 'a', 'd', 'e']);
    expect([slots.get('d'), slots.get('e')]).toEqual([1, 3]);
  });

  it('dashes once the hues run out', () => {
    const styles = Array.from({ length: 18 }, (_, i) => slotStyle(i, false));
    expect(styles.slice(0, 6).every((s) => s.dash === 0)).toBe(true);
    expect(new Set(styles.map((s) => `${s.color}|${s.dash}`)).size).toBe(18);
  });
});

describe('hash', () => {
  afterEach(() => vi.unstubAllGlobals());
  const range = { feed: 'f', from: '2026-01-01', to: '2026-01-02' };
  const read = (producers: string[] | null) => {
    const hash = hashFor(range, { type: 'home' }, producers);
    vi.stubGlobal('location', { hash });
    return readHash()?.producers;
  };

  it('keeps the compared producers, in order', () => {
    expect(read(['gtfs.zone/moonphase', 'a, b&c'])).toEqual([
      'gtfs.zone/moonphase',
      'a, b&c',
    ]);
    expect(read([])).toEqual([]);
    expect(read(null)).toBeNull();
  });
});
