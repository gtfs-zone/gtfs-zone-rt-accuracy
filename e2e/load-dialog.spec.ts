/** The load dialog once a feed is open, and its link to the dataset's page. */

import { expect, test } from '@playwright/test';
import { openScores } from './accuracy';

test('lists the open archive feed once', async ({ page }, testInfo) => {
  await openScores(page, testInfo);
  await page.click('#load-btn');
  const rows = page.locator('[data-offer-id], [data-stored-id]');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute('aria-current', 'true');
});

test('links the archive heading to the page of the dataset', async ({
  page,
}, testInfo) => {
  await openScores(page, testInfo);
  await page.click('#load-btn');
  await expect(
    page.getByRole('link', { name: 'Recorded realtime', exact: true })
  ).toHaveAttribute('href', 'https://gtfs.zone/data/rt-archive/');
});
