/**
 * Score view stills, one test per shot, as Argos screenshots named
 * <project>/<slug>. Feed, basemap and package come from web-common's pinned
 * fixtures.
 */

import { test } from '@playwright/test';
import { screenshot } from 'gtfs-zone-web-common/testing/helpers.js';
import { openRoute, openScores, settle, toggleProducer } from './accuracy';

test.describe('desktop', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await openScores(page, testInfo);
  });

  test('01 scores', async ({ page }) => {
    await screenshot(page, '01-scores');
  });

  test('02 route-red', async ({ page }) => {
    await openRoute(page, 'Red');
    await screenshot(page, '02-route-red');
  });

  test('03 methods', async ({ page }) => {
    await toggleProducer(page, 'gtfs.zone/tortoise');
    await toggleProducer(page, 'gtfs.zone/tortoise-late');
    await settle(page);
    await screenshot(page, '03-methods');
  });

  test('04 methods-guide', async ({ page }) => {
    await page.click('[data-methods]');
    await settle(page);
    await screenshot(page, '04-methods-guide');
  });

  test('06 benchmark', async ({ page }) => {
    await toggleProducer(page, 'gtfs.zone/tortoise');
    await page.locator('#benchmark').scrollIntoViewIfNeeded();
    await settle(page);
    await screenshot(page, '06-benchmark');
  });

  test('07 benchmarks-guide', async ({ page }) => {
    await page.locator('[data-benchmarks]').click();
    await settle(page);
    await screenshot(page, '07-benchmarks-guide');
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('05 methods-phone', async ({ page }, testInfo) => {
    await openScores(page, testInfo);
    await page.click('#dock-browse');
    await toggleProducer(page, 'gtfs.zone/tortoise');
    await settle(page);
    await screenshot(page, '05-methods-phone');
  });
});
