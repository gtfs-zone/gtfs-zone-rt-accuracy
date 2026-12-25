/**
 * The producer picker, with a method and variants that exist only in the
 * fixture: nothing in the app may depend on which methods are published.
 */

import { expect, test, type Page } from '@playwright/test';
import { openScores, toggleProducer, waitForScores } from './accuracy';
import { MANIFEST } from './tides-fixture';

const METHOD = 'gtfs.zone/tortoise';
const OLD = 'gtfs.zone/tortoise-late';

/** Rings of the ghosts on the map, as their image names. */
function ghostRings(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const { mapCtrl } = (
      window as unknown as {
        gtfsAccuracy: {
          mapCtrl: {
            map: {
              getSource(id: string): {
                getData(): Promise<GeoJSON.FeatureCollection>;
              };
            };
          };
        };
      }
    ).gtfsAccuracy;
    const data = await mapCtrl.map.getSource('ghosts').getData();
    return data.features
      .filter((f) => f.geometry.type === 'Point')
      .map((f) => String(f.properties?.image));
  });
}

test('an unknown method loads, scores, draws ghosts and is credited', async ({
  page,
}, testInfo) => {
  await openScores(page, testInfo);
  const body = page.locator('#report-body');
  const summary = page.locator('#report-shared');
  await expect(body).not.toContainText('Tortoise');
  const samples = await body.locator('p').first().textContent();

  await toggleProducer(page, METHOD);
  await expect(page.locator('.u-legend')).toContainText('Tortoise pace');
  await expect(body).toContainText('Tortoise pace (tortoise)');
  await expect(summary).toContainText('all 3 producers cover');
  await expect(summary).toContainText(
    'Tortoise pace (tortoise) limits this most'
  );
  // Ticking a method leaves the samples where they were.
  expect(await body.locator('p').first().textContent()).toBe(samples);

  await page.locator(`[data-ghost="${METHOD}"]`).check();
  const plot = page.locator('[data-plot]');
  const box = (await plot.boundingBox())!;
  await plot.click({ position: { x: box.width / 2, y: 10 } });
  const color = await page
    .locator(`[data-producer="${METHOD}"] line`)
    .getAttribute('stroke');
  await expect
    .poll(async () => (await ghostRings(page)).some((i) => i.includes(color!)))
    .toBe(true);

  await page.click('[data-methods]');
  const page_ = page.locator('[data-method="tortoise"]');
  await expect(page_).toContainText('a tortoise & <never> naps');
  await expect(page_).toContainText('Aesop, CC0-1.0');
  await expect(page_.getByRole('link', { name: 'Fables' })).toHaveAttribute(
    'href',
    'https://example.org/fables'
  );
});

test('marks an older replay, and offers what the manifest lists', async ({
  page,
}, testInfo) => {
  await openScores(page, testInfo);
  await expect(page.locator(`[data-producer="${OLD}"]`)).toContainText(
    'older versions'
  );
  await expect(page.locator(`[data-producer="${METHOD}"]`)).not.toContainText(
    'older versions'
  );
  await expect(
    page.locator('[data-producer="gtfs.zone/tortoise-new"]')
  ).toBeDisabled();
  await expect(page.locator('[data-producer*="hare"]')).toHaveCount(0);
  await toggleProducer(page, OLD);
  await expect(page.locator('#report-body')).toContainText(
    'was not replayed with its current version on every day'
  );
});

test('a link keeps the compared producers and their colors', async ({
  page,
}, testInfo) => {
  // Loads twice.
  test.slow();
  await openScores(page, testInfo);
  const swatch = (producer: string) =>
    page.locator(`[data-producer="${producer}"] line`).getAttribute('stroke');
  await toggleProducer(page, METHOD);
  const color = await swatch(METHOD);
  await toggleProducer(page, 'agency');
  expect(await swatch(METHOD)).toBe(color);
  await expect(page.locator('.u-legend')).not.toContainText('agency');
  expect(new URL(page.url()).hash).toContain('producer=vendor');

  await page.reload();
  await waitForScores(page);
  await expect(page.locator(`[data-producer="${METHOD}"]`)).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.locator('[data-producer="agency"]')).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});

for (const [name, manifest, note] of [
  ['no manifest', null, 'No replayed methods are published.'],
  ['a newer manifest', { ...MANIFEST, schema_version: 9 }, 'format 9'],
] as const) {
  test(`scores the recorded producers with ${name}`, async ({
    page,
  }, testInfo) => {
    await openScores(page, testInfo, manifest);
    await expect(page.locator('[data-producer]')).toHaveCount(2);
    await expect(page.locator('#producers')).toContainText(note);
  });
}
