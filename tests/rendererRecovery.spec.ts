import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

test('unsupported WebGPU falls back and a transient near-district 503 recovers', async ({
  page,
}) => {
  test.setTimeout(360_000);
  await page.setViewportSize({ width: 192, height: 240 });
  const errors: string[] = [],
    consoleErrors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  let attempts = 0;
  await page.route(
    '**/assets/city/district-meridian-campus.glb.gz',
    async (route) => {
      attempts++;
      if (attempts === 1)
        await route.fulfill({ status: 503, body: 'Temporary test outage' });
      else await route.continue();
    },
  );
  await page.addInitScript(() => {
    localStorage.setItem('codeverse:visited', '1');
    Object.defineProperty(navigator, 'gpu', {
      get: () => undefined,
      configurable: true,
    });
  });
  await page.route('**/assets/library/retired-gardener.glb', (route) =>
    route.fulfill({ status: 503, body: 'Deliberate optional resident outage' }),
  );
  await page.goto('/?renderer=auto&renderAudit=1');
  await page.waitForFunction(
    () =>
      document.querySelector('main')?.getAttribute('data-phase') === 'ready',
    undefined,
    { timeout: 240_000 },
  );
  await page.waitForFunction(
    () => {
      const scene = window.__renderScene;
      return (
        scene &&
        scene.metadata.streaming().failed.length === 0 &&
        scene.metadata.streaming().resident.includes('Meridian Campus')
      );
    },
    undefined,
    { timeout: 60_000 },
  );
  await enterCity(page);
  expect(
    await page.evaluate(
      () => window.__CODEVERSE__!.city.unavailableOptionalResidents,
    ),
  ).toContain('retired-gardener');
  expect(attempts).toBeGreaterThanOrEqual(2);
  expect(
    await page.evaluate(() => window.__renderScene!.getEngine().getClassName()),
  ).not.toBe('WebGPUEngine');
  expect(await page.locator('canvas').count()).toBe(1);
  expect(errors).toEqual([]);
  expect(
    consoleErrors.filter(
      (e) => !e.includes('503') && !e.includes('District load failed'),
    ),
  ).toEqual([]);
});
