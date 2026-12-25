/** The timeline of a loaded day whose last trips run past midnight. */

import { expect, test } from '@playwright/test';
import { openScores } from './accuracy';

test.skip(({ colorScheme }) => colorScheme === 'dark', 'the same in any theme');

test('spans the service day on a labeled axis and seeks by key', async ({
  page,
}, testInfo) => {
  await openScores(page, testInfo);
  const timeline = page.locator('#timeline');
  // The hours after midnight belong to the day before.
  const days = timeline.locator('[data-days] span');
  await expect(days).toHaveCount(1);
  await expect(days).toHaveText('Wed, Oct 7');
  await expect(days).toHaveAttribute('title', /100% recorded/);
  await expect(timeline.getByRole('button')).toHaveCount(3);

  const plot = timeline.locator('[data-plot]');
  const now = async () => Number(await plot.getAttribute('aria-valuenow'));
  await plot.focus();
  const first = await now();
  await page.keyboard.press('ArrowRight');
  expect(await now()).toBe(first + 60);
  await page.keyboard.press('Shift+ArrowRight');
  expect(await now()).toBe(first + 3660);
  await page.keyboard.press('End');
  expect(String(await now())).toBe(await plot.getAttribute('aria-valuemax'));
  await expect(plot).toHaveAttribute('aria-valuetext', /Oct 8/);
  await page.keyboard.press('Home');
  expect(await now()).toBe(first);
});
