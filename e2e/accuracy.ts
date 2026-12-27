/**
 * Steps for the screenshot specs, on top of the shared helpers in
 * gtfs-zone-web-common/testing: serving the MBTA demo feed and a TIDES package
 * built from it as the archive, loading them, and waiting for the scores and
 * the map.
 */

import { expect, type Page, type TestInfo } from '@playwright/test';
import {
  FEEDS,
  fixturePath,
  preparePage,
  waitForMapIdle,
} from 'gtfs-zone-web-common/testing/helpers.js';
import { CONFIG } from '../src/config';
import type { ArchiveIndex } from '../src/modules/archive-index';
import { MANIFEST, mbtaDemoTides, type ArchivedDay } from './tides-fixture';

const MAP_PATH = 'gtfsAccuracy.mapCtrl.map';

const FEED = 'mbta-demo';
const GTFS_URL = `${CONFIG.ARCHIVE_BASE}/gtfs/${FEED}.zip`;

/** Built once per worker; every test loads the same bytes. */
let tides: ArchivedDay | null = null;

/** Wait for the map to come to rest, then a pause for CSS transitions. */
export async function settle(page: Page, extraMs = 800): Promise<void> {
  await waitForMapIdle(page, MAP_PATH);
  await page.waitForTimeout(extraMs);
}

/** Wait until the panel shows scores and no status line. */
export async function waitForScores(page: Page): Promise<void> {
  await expect(page.locator('#horizon-chart')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('#report-head .loading')).toHaveCount(0, {
    timeout: 90_000,
  });
}

/** Serve an archive that holds `days` of `FEED`, and its GTFS. */
async function mockArchive(
  page: Page,
  days: ArchivedDay[],
  manifest: object | null
): Promise<void> {
  const index: ArchiveIndex = {
    feeds: {
      [FEED]: {
        producer: 'agency',
        dates: Object.fromEntries(days.map((d) => [d.date, d.entry])),
      },
    },
  };
  await page.route(`${CONFIG.ARCHIVE_BASE}/**`, (route) => {
    const url = route.request().url();
    if (url === GTFS_URL) {
      return route.fulfill({
        path: fixturePath(FEEDS.mbtaDemo),
        contentType: 'application/zip',
      });
    }
    const { pathname } = new URL(url);
    if (pathname === '/index.json') {
      return route.fulfill({ json: index });
    }
    if (pathname === '/methods.json' && manifest) {
      return route.fulfill({ json: manifest });
    }
    const [, tides, feed, date, ...file] = pathname.split('/');
    const body =
      tides === 'tides' && feed === FEED
        ? days.find((d) => d.date === date)?.files.get(file.join('/'))
        : undefined;
    return body === undefined
      ? route.fulfill({ status: 404 })
      : route.fulfill({ body });
  });
}

/**
 * Open the app on a mocked archive, then load its one day through the shared
 * load modal and the date step after it.
 */
export async function openScores(
  page: Page,
  testInfo: TestInfo,
  manifest: object | null = MANIFEST
): Promise<void> {
  tides ??= mbtaDemoTides(GTFS_URL);
  await preparePage(page, testInfo, { helpPages: ['welcome'] });
  await mockArchive(page, [tides], manifest);
  await page.goto('/');
  await page.click('#load-btn');
  await page.locator(`[data-offer-id="${FEED}"]`).click();
  await page
    .locator('.modal-open, dialog[open]')
    .filter({ has: page.locator('#load-from') })
    .getByRole('button', { name: 'Load', exact: true })
    .click();
  await waitForScores(page);
  await settle(page);
}

/** Open a link to `count` days of a few routes, comparing `producers`. */
export async function openDays(
  page: Page,
  testInfo: TestInfo,
  count: number,
  producers: string[]
): Promise<void> {
  const days = Array.from({ length: count }, (_, day) =>
    mbtaDemoTides(GTFS_URL, { day, routes: ['1', 'CR-Providence'] })
  );
  await preparePage(page, testInfo, { helpPages: ['welcome'] });
  await mockArchive(page, days, MANIFEST);
  const link = new URLSearchParams([
    ['feed', FEED],
    ['from', days[0].date],
    ['to', days[count - 1].date],
    ...producers.map((p) => ['producer', p]),
  ]);
  await page.goto(`/#${link}`);
  await waitForScores(page);
}

/** Narrow the scores to one route through its By route row. */
export async function openRoute(page: Page, routeId: string): Promise<void> {
  await page.locator(`[data-route="${routeId}"]`).click();
  await waitForScores(page);
  await settle(page);
}

/** Tick or untick a producer in the picker, and wait for the new scores. */
export async function toggleProducer(
  page: Page,
  producer: string
): Promise<void> {
  const row = page.locator(`[data-producer="${producer}"]`);
  const pressed = await row.getAttribute('aria-pressed');
  await row.click();
  await expect(row).toHaveAttribute(
    'aria-pressed',
    pressed === 'true' ? 'false' : 'true'
  );
  await waitForScores(page);
}
