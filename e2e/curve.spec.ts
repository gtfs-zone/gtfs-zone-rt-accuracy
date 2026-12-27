/**
 * The curve section from fit to download. The fit itself is covered in
 * tests/curve.test.ts.
 */

import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { curveProblem, type CurveFile } from '../src/metrics/curve';
import { openDays, toggleProducer } from './accuracy';

test.skip(({ colorScheme }) => colorScheme === 'dark', 'the same in any theme');

const METHOD = 'gtfs.zone/tortoise';
const OLD = 'gtfs.zone/tortoise-late';

test('a curve is fitted, previewed and downloaded', async ({
  page,
}, testInfo) => {
  test.slow();
  await openDays(page, testInfo, 12, ['agency', METHOD, OLD]);
  const section = page.locator('#curve');
  await section.locator('summary').click();
  const fit = section.locator('[data-curve-fit]');
  // The first producer a curve can be fitted for is picked.
  await expect(section.locator('#curve-producer')).toHaveValue(METHOD);
  await expect(section).toContainText('8 days to fit on, 4 to test on');

  await section.locator('#curve-routes').check();
  await fit.click();
  await expect(section.locator('#curve-chart canvas')).toBeVisible();
  const scores = section.locator('[data-curve-scores] tbody tr');
  await expect(scores).toHaveCount(5);
  await expect(scores.first()).toContainText(/Score\s*\d+\.\d%\s*\d+\.\d%/);
  await expect(section).toContainText('Tested on 4 days');
  await expect(section).toContainText('close to what the curve gives live');

  const [saved] = await Promise.all([
    page.waitForEvent('download'),
    section.locator('[data-curve-download]').click(),
  ]);
  expect(saved.suggestedFilename()).toBe('mbta-demo-tortoise-curve.json');
  const file = JSON.parse(
    await readFile(await saved.path(), 'utf8')
  ) as CurveFile;
  expect(curveProblem(file)).toBeNull();
  expect(file).toMatchObject({
    feed: 'mbta-demo',
    method: 'tortoise',
    method_version: 2,
    params_hash: 'aaaaaaaa',
    params: { nap: 1, shell: null },
    fitted: { days: 8 },
  });
  expect(Object.keys(file.routes ?? {})).toContain('1');

  // Another split makes the result stale.
  const from = section.locator('#curve-from');
  await from.fill(file.fitted.to);
  await from.press('Tab');
  await expect(section.locator('#curve-chart')).toHaveCount(0);
  await expect(section).toContainText('7 days to fit on, 5 to test on');

  // So does dropping the producer, and what is left cannot be fitted.
  await fit.click();
  await expect(section.locator('#curve-chart')).toBeVisible();
  await toggleProducer(page, METHOD);
  await expect(section.locator('#curve-chart')).toHaveCount(0);
  await expect(fit).toBeDisabled();
  await expect(section).toContainText('replayed with the current version');
  await toggleProducer(page, OLD);
  await expect(section).toContainText('Recorded predictions do not say');
});

test('one day is too few for a curve', async ({ page }, testInfo) => {
  await openDays(page, testInfo, 1, ['agency', METHOD]);
  const section = page.locator('#curve');
  await section.locator('summary').click();
  await expect(section).toContainText('at least 5 days to fit on');
  await expect(section.locator('[data-curve-fit]')).toBeDisabled();
  await section.locator('[data-curves]').click();
  await expect(
    page.getByRole('link', { name: 'TheTransitClock' })
  ).toHaveAttribute('href', 'https://github.com/TheTransitClock/transitime');
});
