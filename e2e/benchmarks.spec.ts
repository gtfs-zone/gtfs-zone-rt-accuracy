/**
 * The benchmark section and its guide. The scoring, and that a benchmark is
 * only data, are covered in tests/benchmarks.test.ts.
 */

import { expect, test } from '@playwright/test';
import { BENCHMARKS } from '../src/metrics/benchmarks';
import {
  openRoute,
  openScores,
  toggleProducer,
  waitForScores,
} from './accuracy';

test.skip(({ colorScheme }) => colorScheme === 'dark', 'the same in any theme');

test('benchmarks follow the producers, the filter and the choice', async ({
  page,
}, testInfo) => {
  // Loads twice.
  test.slow();
  await openScores(page, testInfo);
  const section = page.locator('#benchmark');
  const scores = section.locator('tbody tr').first().locator('td');
  const samples = section.locator('tbody tr').last();
  await expect(section).toContainText(BENCHMARKS[0].name);
  await expect(section.locator('tbody tr')).toHaveCount(
    BENCHMARKS[0].buckets.length + 4
  );
  await expect(scores).toHaveCount(3);
  await expect(scores.nth(1)).toHaveText(/^\d+%$/);

  await toggleProducer(page, 'gtfs.zone/tortoise');
  await expect(scores).toHaveCount(4);
  const all = await samples.textContent();
  await openRoute(page, 'Red');
  await expect(samples).not.toHaveText(all!);

  const other = BENCHMARKS[1];
  await section.locator(`[data-benchmark="${other.id}"]`).click();
  await expect(section).toContainText(other.name);
  await page.reload();
  await waitForScores(page);
  await expect(section).toContainText(other.name);

  await section.locator('[data-benchmarks]').click();
  for (const b of BENCHMARKS) {
    const guide = page.locator(`[data-benchmark-guide="${b.id}"]`);
    await expect(guide).toContainText(b.name);
    await expect(
      guide.getByRole('link', { name: b.sources[0].label })
    ).toHaveAttribute('href', b.sources[0].url);
  }
});
