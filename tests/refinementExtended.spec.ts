import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { enterCity } from './enterCity';
/** Native wall-time observation. Intentionally separate from accelerated controller evidence.
 * Software Chromium on this host is NOT an ordinary-PC GPU benchmark. */
test('eight-minute native observation records UI/resource invariants, not a performance gate', async ({
  page,
}) => {
  test.setTimeout(900000);
  page.setDefaultTimeout(120000);
  await page.setViewportSize({ width: 320, height: 240 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('codeverse:visited', '1');
    localStorage.setItem(
      'codeverse:character:v1',
      JSON.stringify({ outfit: 'male-default', cap: false }),
    );
  });
  await page.goto('/?renderer=webgl2&renderAudit=1&performance=1');
  await enterCity(page);
  await page.waitForFunction(() => !!window.__CODEVERSE__);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.evaluate(() =>
    window.__CODEVERSE_PERF__!.start(
      'native SwiftShader wall-time observation; NOT owner hardware acceptance',
    ),
  );
  const start = Date.now(),
    samples: unknown[] = [];
  const sample = async () => {
    const scene = await page.evaluate(() => {
      const s = window.__renderScene!,
        d = window.__CODEVERSE__!;
      return {
        clock: d.city.clock,
        x: d.x,
        z: d.z,
        health: d.health,
        meshes: s.meshes.length,
        materials: s.materials.length,
        textures: s.textures.length,
        skeletons: s.skeletons.length,
        animations: s.animationGroups.length,
        population: d.city.pedestrians.length,
        visible: d.city.pedestrians.filter((p) => p.visible).length,
        fps: s.getEngine().getFps(),
        frameDt: d.frameDt,
        stream: s.metadata.streaming(),
      };
    });
    expect(scene.population).toBeLessThanOrEqual(52);
    expect(
      [scene.x, scene.z, scene.health, scene.clock, scene.fps].every(
        Number.isFinite,
      ),
    ).toBe(true);
    expect(scene.stream.failed).toEqual([]);
    const performance = await cdp.send('Performance.getMetrics');
    samples.push({
      wallSeconds: (Date.now() - start) / 1000,
      ...scene,
      performance: performance.metrics.filter((m: { name: string }) =>
        [
          'JSHeapUsedSize',
          'JSHeapTotalSize',
          'Nodes',
          'Documents',
          'TaskDuration',
        ].includes(m.name),
      ),
    });
    console.log('native session sample', JSON.stringify(samples.at(-1)));
  };
  await sample();
  for (let minute = 0; minute < 8; minute++) {
    await page.keyboard.down(minute % 2 ? 's' : 'w');
    await page.waitForTimeout(30000);
    await page.keyboard.up(minute % 2 ? 's' : 'w');
    if (minute % 2 === 0) {
      await page.keyboard.press('h');
      await expect(
        page.getByRole('dialog', { name: 'Controls and accessibility' }),
      ).toBeVisible();
      await page.keyboard.press('h');
      await expect(
        page.getByRole('dialog', { name: 'Controls and accessibility' }),
      ).toHaveCount(0);
    } else {
      await page.keyboard.press('m');
      await expect(
        page.getByRole('dialog', { name: 'City street map' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('dialog', { name: 'City street map' }),
      ).toHaveCount(0);
    }
    await page.waitForTimeout(30000);
    await sample();
  }
  expect(errors).toEqual([]);
  await mkdir('artifacts/milestone3-refinement', { recursive: true });
  await writeFile(
    'artifacts/milestone3-refinement/extended-session.json',
    JSON.stringify(
      {
        wallSeconds: (Date.now() - start) / 1000,
        viewport: { width: 320, height: 240 },
        samples,
        renderedFrameProbe: await page.evaluate(() =>
          window.__CODEVERSE_PERF__!.stop(),
        ),
        errors,
        limitations:
          'Native software Chromium at fixed small viewport on 4GB host. Engine FPS is environment-specific; JS heap is not total process/GPU memory. No claim of hardware FPS, driving soak completion, dense-crowd coverage or leak freedom.',
      },
      null,
      2,
    ),
  );
});
