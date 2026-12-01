/**
 * Steps for the screenshot specs, on top of the shared helpers in
 * gtfs-zone-web-common/testing: loading the MBTA demo feed and a TIDES package
 * built from it, and waiting for the scores and the map.
 */

import { expect, type Page, type TestInfo } from '@playwright/test';
import {
  FEEDS,
  fixturePath,
  loadFeedFile,
  preparePage,
  waitForMapIdle,
} from 'gtfs-zone-web-common/testing/helpers.js';
import { CONFIG } from '../src/config';
import { mbtaDemoTides } from './tides-fixture';

const MAP_PATH = 'gtfsAccuracy.mapCtrl.map';

/** Built once per worker; every test loads the same bytes. */
let tides: ReturnType<typeof mbtaDemoTides> | null = null;

/** Wait for the map to come to rest, then a pause for CSS transitions. */
export async function settle(page: Page, extraMs = 800): Promise<void> {
  await waitForMapIdle(page, MAP_PATH);
  await page.waitForTimeout(extraMs);
}

/** Wait until the panel shows scores and no status line. */
async function waitForScores(page: Page): Promise<void> {
  await expect(page.locator('#horizon-chart')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('#report-head .loading')).toHaveCount(0, {
    timeout: 90_000,
  });
}

/**
 * Open the app with an empty archive index, then load the MBTA demo GTFS
 * through the shared load modal and the package in the step after it.
 */
export async function openScores(
  page: Page,
  testInfo: TestInfo
): Promise<void> {
  tides ??= mbtaDemoTides();
  await preparePage(page, testInfo, { helpPages: ['welcome'] });
  await page.route(`${CONFIG.ARCHIVE_BASE}/**`, (route) =>
    route.fulfill({ status: 200, json: { feeds: {} } })
  );
  await page.goto('/');
  await page.click('#load-btn');
  await loadFeedFile(page, fixturePath(FEEDS.mbtaDemo));
  const step = page
    .locator('.modal-open, dialog[open]')
    .filter({ has: page.locator('#load-package') });
  await step.locator('#load-package').setInputFiles(tides);
  await step.getByRole('button', { name: 'Load', exact: true }).click();
  await waitForScores(page);
  await settle(page);
}

/** Narrow the scores to one route through its By route row. */
export async function openRoute(page: Page, routeId: string): Promise<void> {
  await page.locator(`[data-route="${routeId}"]`).click();
  await waitForScores(page);
  await settle(page);
}
