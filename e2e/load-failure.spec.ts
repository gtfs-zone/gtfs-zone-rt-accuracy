/**
 * Files of the archive that do not arrive. Which faults count, and that each
 * row is read once, is covered in tests/archive-file.test.ts.
 */

import { expect, test, type Page } from '@playwright/test';
import { CONFIG } from '../src/config';
import { openScores, toggleProducer, waitForScores } from './accuracy';

const METHOD = 'gtfs.zone/tortoise';

/**
 * Break the archive file ending in `file` for its next `times` requests;
 * returns how often it was asked for.
 */
async function breakFile(
  page: Page,
  file: string,
  times: number,
  how: 'abort' | 503 | 404 = 'abort'
): Promise<() => number> {
  let asked = 0;
  await page.route(`${CONFIG.ARCHIVE_BASE}/**/${file}`, (route) => {
    if (++asked > times) {
      return route.fallback();
    }
    return how === 'abort'
      ? route.abort('connectionreset')
      : route.fulfill({ status: how });
  });
  return () => asked;
}

const notice = (page: Page) => page.locator('#failures [role="alert"]');

test.skip(({ colorScheme }) => colorScheme === 'dark', 'the same in any theme');

test('a package file that fails for good is named and can be retried', async ({
  page,
}, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  const asked = await breakFile(page, 'vehicle_locations.csv', 3);
  await page.reload();
  await expect(notice(page)).toContainText(
    /vehicle_locations\.csv of \d{4}-\d{2}-\d{2} \(the connection failed\)/,
    { timeout: 60_000 }
  );
  expect(asked()).toBe(3);
  await expect(page.locator('.loading')).toHaveCount(0);
  await expect(page.locator('#horizon-chart')).toHaveCount(0);

  await page.getByRole('button', { name: 'Retry' }).click();
  await waitForScores(page);
  await expect(notice(page)).toHaveCount(0);
});

test('a missing package file stops the load instead of leaving a day out', async ({
  page,
}, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  const asked = await breakFile(page, 'stop_visits.csv', 9, 404);
  await page.reload();
  await expect(notice(page)).toContainText('it is not in the archive', {
    timeout: 60_000,
  });
  expect(asked()).toBe(1);
  await expect(page.locator('#horizon-chart')).toHaveCount(0);
});

test('a passing failure is ridden out', async ({ page }, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  const asked = await breakFile(page, 'stop_time_predictions.csv', 2, 503);
  await page.reload();
  await waitForScores(page);
  expect(asked()).toBe(3);
  await expect(notice(page)).toHaveCount(0);
});

test('a method that fails is unticked and leaves the scores', async ({
  page,
}, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  const summary = await page.locator('#report-shared').textContent();
  await breakFile(page, 'tortoise.csv', 3);
  const row = page.locator(`[data-producer="${METHOD}"]`);
  await row.click();
  await expect(page.locator('#horizon-chart')).toBeVisible();
  await expect(notice(page)).toContainText('predictions/tortoise.csv', {
    timeout: 30_000,
  });
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  await waitForScores(page);
  expect(await page.locator('#report-shared').textContent()).toBe(summary);
  expect(new URL(page.url()).hash).not.toContain('producer');

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await waitForScores(page);
  await expect(page.locator('#report-shared')).toContainText('3 producers');
  await expect(notice(page)).toHaveCount(0);
  await toggleProducer(page, METHOD);
});

test('without the archive index, the page says so and can retry', async ({
  page,
}, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  await breakFile(page, 'index.json', 3);
  await page.reload();
  await expect(notice(page)).toContainText(
    'Could not read the archive index: the connection failed',
    { timeout: 30_000 }
  );
  await page.getByRole('button', { name: 'Retry' }).click();
  await waitForScores(page);
});

test('the GTFS can be retried on its own', async ({ page }, testInfo) => {
  test.slow();
  await openScores(page, testInfo);
  await breakFile(page, 'mbta-demo.zip', 3);
  await page.reload();
  await expect(notice(page)).toContainText('No GTFS snapshot', {
    timeout: 60_000,
  });
  await waitForScores(page);
  await page.getByRole('button', { name: 'Retry' }).click();
  await waitForScores(page);
  await expect(notice(page)).toHaveCount(0);
  await expect(page.locator('#report-body')).not.toContainText('GTFS snapshot');
});
