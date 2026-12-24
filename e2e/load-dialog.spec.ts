/** The load dialog once a feed is open. */

import { expect, test } from '@playwright/test';
import { openScores } from './accuracy';

test('lists the open archive feed once', async ({ page }, testInfo) => {
  await openScores(page, testInfo);
  await page.click('#load-btn');
  const rows = page.locator('[data-offer-id], [data-stored-id]');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute('aria-current', 'true');
});
