/**
 * Score view stills, one test per shot, as Argos screenshots named
 * <project>/<slug>. Feed, basemap and package come from web-common's pinned
 * fixtures.
 */

import { test } from '@playwright/test';
import { screenshot } from 'gtfs-zone-web-common/testing/helpers.js';
import { openRoute, openScores } from './accuracy';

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
});

test.describe('mobile', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await openScores(page, testInfo);
  });

  test('03 mobile-scores @mobile', async ({ page }) => {
    await screenshot(page, '03-mobile-scores');
  });
});
