/**
 * A TIDES package built from web-common's MBTA demo feed, for the screenshot
 * specs: the reference weekday's subway, tram, route 1, route 66 and
 * CR-Providence trips, with seeded random delays as the actuals, vehicle
 * fixes between stops, and two producers whose predictions drift from the
 * actuals by different amounts. Next to it, a manifest of a made-up prediction
 * method and the predictions of its variants: the app must need no change for
 * a method it has never heard of.
 */

import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import Papa from 'papaparse';
import {
  FEEDS,
  fixturePath,
  mbtaDemoManifest,
} from 'gtfs-zone-web-common/testing/helpers.js';
import type { ArchiveDay } from '../src/modules/archive-index';

type Row = Record<string, string>;

const EXTRA_ROUTES = ['1', '66', 'CR-Providence'];
/** Seconds between prediction updates and between vehicle fixes. */
const PREDICTION_STEP = 120;
const FIX_STEP = 60;
/** Predictions start this long before a stop's actual time, in seconds. */
const LOOKAHEAD = 3600;
const DWELL = 20;
/** Error per second of horizon: bias and spread. */
interface Drift {
  name: string;
  bias: number;
  spread: number;
}
const PRODUCERS: Drift[] = [
  { name: 'agency', bias: 0.04, spread: 0.12 },
  { name: 'vendor', bias: -0.02, spread: 0.06 },
];

const text = (en: string) => ({ en, fr: `${en} (fr)`, de: `${en} (de)` });
const variant = (id: string, hours: number, params_hash: string) => ({
  id,
  producer: `gtfs.zone/${id}`,
  method: 'tortoise',
  params: { nap: hours, shell: null },
  params_hash,
});

/** The archive's `methods.json`. */
export const MANIFEST = {
  schema_version: 1,
  generator: { name: 'fixture', version: '1' },
  methods: {
    tortoise: {
      version: 2,
      name: text('Tortoise pace'),
      summary: text(
        'Assumes every vehicle is as steady as a tortoise & <never> naps.'
      ),
      needs: ['fixes', 'history'],
      params: [
        {
          name: 'nap',
          type: 'number',
          default: 1,
          unit: 'h',
          description: text('How long the hare sleeps.'),
        },
        {
          name: 'shell',
          type: 'number',
          default: null,
          unit: 'kg',
          description: text('Weight carried.'),
        },
      ],
      credits: [
        {
          project: 'Fables',
          authors: 'Aesop',
          license: 'CC0-1.0',
          url: 'https://example.org/fables',
          idea: 'Slow and steady wins the race.',
        },
      ],
    },
  },
  variants: [
    variant('tortoise', 1, 'aaaaaaaa'),
    variant('tortoise-late', 2, 'bbbbbbbb'),
    variant('tortoise-new', 3, 'cccccccc'),
  ],
};

/** The variants replayed on the day; the second one before version 2. */
const VARIANTS: (Drift & { id: string; version: number; hash: string })[] = [
  {
    id: 'tortoise',
    name: 'gtfs.zone/tortoise',
    bias: 0.01,
    spread: 0.05,
    version: 2,
    hash: 'aaaaaaaa',
  },
  {
    id: 'tortoise-late',
    name: 'gtfs.zone/tortoise-late',
    bias: 0.08,
    spread: 0.05,
    version: 1,
    hash: 'bbbbbbbb',
  },
];

/** Seeded PRNG (mulberry32), so every run builds the same package. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

function table(files: Record<string, Uint8Array>, name: string): Row[] {
  const text = new TextDecoder().decode(files[name]);
  return Papa.parse<Row>(text, { header: true, skipEmptyLines: true }).data;
}

function seconds(time: string): number {
  const [h, m, s] = time.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

/** Ends with a line break, as the archive's files do. */
const csv = (rows: Row[]) => `${Papa.unparse(rows)}\n`;

interface Stop {
  seq: string;
  stopId: string;
  sched: number;
  /** Actual time at the stop, in epoch seconds. */
  actual: number;
  lat: number;
  lon: number;
}

/** One day of an archive feed, as the files the archive serves for it. */
export interface ArchivedDay {
  date: string;
  /** The day's entry in the archive's `index.json`. */
  entry: ArchiveDay;
  /** File contents by path within the package. */
  files: Map<string, string>;
}

/** Another day than the reference weekday, and only some of its routes. */
interface Slice {
  /** Days after the reference weekday, which stay in daylight saving time. */
  day: number;
  routes: string[];
}

/** The package, naming `gtfsUrl` as the GTFS it was built against. */
export function mbtaDemoTides(gtfsUrl: string, slice?: Slice): ArchivedDay {
  const { dates, servicesByDay, routesByMode } = mbtaDemoManifest();
  const routes = new Set(
    slice?.routes ?? [
      ...routesByMode.subway,
      ...routesByMode.tram,
      ...EXTRA_ROUTES,
    ]
  );
  const day = slice?.day ?? 0;
  const date = dates.weekday;
  const serviceDate = new Date(
    Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(4, 6)) - 1,
      Number(date.slice(6)) + day
    )
  )
    .toISOString()
    .slice(0, 10);
  // The reference weekday is in daylight saving time.
  const midnight = Date.parse(`${serviceDate}T00:00:00-04:00`) / 1000;
  const iso = (t: number) =>
    new Date(t * 1000).toISOString().replace('.000', '');

  const gtfs = unzipSync(readFileSync(fixturePath(FEEDS.mbtaDemo)));
  const services = new Set(servicesByDay.weekday);
  const coords = new Map(
    table(gtfs, 'stops.txt').map((s) => [
      s.stop_id,
      [Number(s.stop_lat), Number(s.stop_lon)] as const,
    ])
  );
  const trips = new Map(
    table(gtfs, 'trips.txt')
      .filter((t) => routes.has(t.route_id) && services.has(t.service_id))
      .map((t) => [t.trip_id, t.route_id])
  );
  const stopTimes = new Map<string, Row[]>();
  for (const st of table(gtfs, 'stop_times.txt')) {
    if (trips.has(st.trip_id)) {
      const list = stopTimes.get(st.trip_id) ?? [];
      list.push(st);
      stopTimes.set(st.trip_id, list);
    }
  }

  const rand = random(20261007 + 2 * day);
  const variantRand = random(20261008 + 2 * day);
  const replayed = new Map<string, Row[]>(VARIANTS.map((v) => [v.id, []]));
  const tripsPerformed: Row[] = [];
  const visits: Row[] = [];
  const fixes: Row[] = [];
  const predictions: Row[] = [];

  const tripIds = [...stopTimes.keys()].sort();
  for (const [n, tripId] of tripIds.entries()) {
    const rows = stopTimes
      .get(tripId)!
      .sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence));
    const vehicle = `v${n}`;
    tripsPerformed.push({
      service_date: serviceDate,
      trip_id_performed: tripId,
      trip_id_scheduled: tripId,
      route_id: trips.get(tripId)!,
      vehicle_id: vehicle,
    });

    // Delay walks from a late start, mostly growing along the trip.
    let delay = Math.round(rand() * 120);
    const stops: Stop[] = rows.map((st, i) => {
      if (i > 0) {
        delay = Math.max(-60, delay + Math.round(5 + gauss(rand) * 25));
      }
      const [lat, lon] = coords.get(st.stop_id)!;
      const sched = midnight + seconds(st.arrival_time);
      return {
        seq: st.stop_sequence,
        stopId: st.stop_id,
        sched,
        actual: sched + delay,
        lat,
        lon,
      };
    });

    for (const [i, s] of stops.entries()) {
      const first = i === 0;
      const last = i === stops.length - 1;
      visits.push({
        service_date: serviceDate,
        trip_id_performed: tripId,
        trip_stop_sequence: String(i + 1),
        scheduled_stop_sequence: s.seq,
        stop_id: s.stopId,
        schedule_arrival_time: iso(s.sched),
        schedule_departure_time: iso(s.sched),
        actual_arrival_time: first ? '' : iso(s.actual),
        actual_departure_time: last ? '' : iso(s.actual + (first ? 0 : DWELL)),
      });
    }

    // Fixes along straight lines between stops.
    for (
      let t = stops[0].actual;
      t <= stops[stops.length - 1].actual;
      t += FIX_STEP
    ) {
      const k = stops.findIndex((s) => s.actual > t);
      const [a, b] = k <= 0 ? [stops[0], stops[0]] : [stops[k - 1], stops[k]];
      const f =
        b.actual > a.actual ? (t - a.actual) / (b.actual - a.actual) : 0;
      fixes.push({
        service_date: serviceDate,
        trip_id_performed: tripId,
        trip_id_scheduled: tripId,
        vehicle_id: vehicle,
        event_timestamp: iso(t),
        latitude: (a.lat + (b.lat - a.lat) * f).toFixed(6),
        longitude: (a.lon + (b.lon - a.lon) * f).toFixed(6),
      });
    }

    // Each producer adds the delay already seen to the schedule, off by an
    // error that grows with the horizon.
    const predict = (p: Drift, rand: () => number, lookahead: number) => {
      const out: Row[] = [];
      for (const [i, s] of stops.entries()) {
        for (
          let ts = s.actual - lookahead;
          ts < s.actual;
          ts += PREDICTION_STEP
        ) {
          const passed = stops.filter((v) => v.actual <= ts);
          const seen = passed.length ? passed[passed.length - 1] : null;
          const known = seen ? seen.actual - seen.sched : 0;
          const horizon = s.actual - ts;
          const error = horizon * (p.bias + gauss(rand) * p.spread);
          const predicted = iso(Math.round(s.sched + known + error));
          out.push({
            service_date: serviceDate,
            trip_id_performed: tripId,
            trip_stop_sequence: String(i + 1),
            scheduled_stop_sequence: s.seq,
            producer: p.name,
            prediction_timestamp: iso(ts),
            trip_id_scheduled: tripId,
            stop_id: s.stopId,
            predicted_arrival_time: predicted,
            predicted_departure_time: predicted,
          });
        }
      }
      return out;
    };
    for (const p of PRODUCERS) {
      predictions.push(...predict(p, rand, LOOKAHEAD));
    }
    for (const v of VARIANTS) {
      replayed.get(v.id)!.push(...predict(v, variantRand, LOOKAHEAD / 2));
    }
  }

  const name = `mbta-demo-${serviceDate}`;
  const tables = {
    trips_performed: tripsPerformed,
    stop_visits: visits,
    vehicle_locations: fixes,
    stop_time_predictions: predictions,
  };
  const datapackage = {
    name,
    title: `MBTA demo ${serviceDate}`,
    resources: Object.keys(tables).map((t) => ({ name: t, path: `${t}.csv` })),
    gtfs_zone: { gtfs: gtfsUrl },
  };
  return {
    date: serviceDate,
    entry: {
      trips: tripsPerformed.length,
      predictions: predictions.length,
      coverage: 1,
      variants: Object.fromEntries([
        ...VARIANTS.map((v) => [
          v.id,
          {
            version: v.version,
            params_hash: v.hash,
            rows: replayed.get(v.id)!.length,
            bytes: 1,
          },
        ]),
        // Withdrawn from the manifest, so it must not be offered.
        ['hare', { version: 1, params_hash: 'dddddddd', rows: 1, bytes: 1 }],
      ]),
    },
    files: new Map([
      ['datapackage.json', JSON.stringify(datapackage)],
      ...Object.entries(tables).map(
        ([t, rows]) => [`${t}.csv`, csv(rows)] as const
      ),
      ...[...replayed].map(
        ([id, rows]) => [`predictions/${id}.csv`, csv(rows)] as const
      ),
    ]),
  };
}
