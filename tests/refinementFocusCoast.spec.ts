import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
/** Targeted final inspection after the broad functional run: field focus,
 * retained resident directions, and the isolated coastal presentation change. */
test('search Escape restores gameplay, resident directions still route, and coastal edge renders', async ({
  page,
}) => {
  test.setTimeout(900000);
  page.setDefaultTimeout(180000);
  await page.setViewportSize({ width: 960, height: 640 });
  const errors: string[] = [],
    consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('codeverse:visited', '1');
    localStorage.setItem(
      'codeverse:character:v1',
      JSON.stringify({ outfit: 'male-default', cap: false }),
    );
  });
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await page.waitForFunction(
    () =>
      document.querySelector('main')?.getAttribute('data-phase') === 'ready',
  );
  await page.evaluate(() => window.__renderScene!.getEngine().stopRenderLoop());
  await page
    .getByRole('navigation', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Play', exact: true })
    .click();
  const tick = (n = 5) =>
    page.evaluate((count) => {
      const s = window.__renderScene!,
        e = s.getEngine(),
        old = e.getDeltaTime;
      e.getDeltaTime = () => 50;
      try {
        for (let i = 0; i < count; i++)
          s.onBeforeAnimationsObservable.notifyObservers(s);
      } finally {
        e.getDeltaTime = old;
      }
    }, n);
  await tick(180);
  await page.keyboard.press('m');
  const map = page.getByRole('dialog', { name: 'City street map' });
  await expect(map).toBeVisible();
  await map
    .getByRole('textbox', { name: 'Find a city location' })
    .fill('no-such-location');
  await expect(map).toContainText('No matching parcel');
  await page.keyboard.press('Escape');
  await expect(map).toHaveCount(0);
  const before = await page.evaluate(() => window.__CODEVERSE__!.z);
  await page.keyboard.down('w');
  await tick(20);
  await page.keyboard.up('w');
  await tick(10);
  expect(await page.evaluate(() => window.__CODEVERSE__!.z)).toBeLessThan(
    before - 0.3,
  );
  await page.keyboard.press('m');
  await map
    .getByRole('button', { name: 'Central Plaza', exact: false })
    .click();
  await map.getByRole('button', { name: 'Start drive', exact: true }).click();
  await tick();
  await expect(map.locator('path[d="M0,0V-22L16,-16L0,-10"]')).toHaveCount(0);
  await map.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(map).toHaveCount(0);
  await expect(
    page.getByRole('dialog', { name: 'Controls and accessibility' }),
  ).toBeVisible();
  await page.keyboard.press('h');
  await expect(
    page.getByRole('dialog', { name: 'Controls and accessibility' }),
  ).toHaveCount(0);
  await tick();
  await page.evaluate(() => {
    const a = window.__CODEVERSE__!.city.pedestrians.find((p) => p.id === 0)!,
      p = window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(a.x, 0, a.z + 1.6);
    p.rotation.y = Math.PI;
  });
  await tick();
  await page
    .getByTestId('interact-prompt')
    .getByRole('button', { name: /^Talk to / })
    .first()
    .click();
  await tick();
  const talk = page.getByRole('dialog', { name: 'Resident conversation' });
  await talk
    .getByRole('button', { name: 'Ask about this neighbourhood' })
    .click();
  await talk.getByRole('button', { name: /^Mark .+ on map$/ }).click();
  await tick(80);
  await expect(talk).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      window.__CODEVERSE__!.city.pedestrians.every(
        (p) => p.state !== 'conversing',
      ),
    ),
  ).toBe(true);
  await page.keyboard.press('m');
  await expect(map.locator('path[d="M0,0V-22L16,-16L0,-10"]')).toHaveCount(1);
  await expect(map).toContainText('Selected waypoint');
  await map.getByRole('button', { name: /Resume/ }).click();
  await tick();
  const capture = async (name: string) => {
    if (process.env.CAPTURE_M3_REFINEMENT !== '1') return;
    await mkdir('artifacts/milestone3-refinement', { recursive: true });
    await page.evaluate(async () => {
      const s = window.__renderScene!,
        e = s.getEngine();
      for (let i = 0; i < 3; i++) {
        e.beginFrame();
        try {
          s.render();
        } finally {
          e.endFrame();
        }
        await new Promise((r) => setTimeout(r, 0));
      }
    });
    await page.screenshot({
      path: `artifacts/milestone3-refinement/${name}.png`,
      timeout: 180000,
    });
    console.log('final coast capture', name);
  };
  await page.evaluate(() => {
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(0, 0, 451.5);
  });
  await tick(160);
  await page.mouse.move(80, 80);
  await page.mouse.down();
  await page.mouse.move(865, 180, { steps: 12 });
  await page.mouse.up();
  await page.mouse.wheel(0, 750);
  await tick(180);
  await page.evaluate(async () => {
    await window.__renderScene!.metadata.inspectDistrict({ x: 0, z: 451.5 });
  });
  await capture('11-coastline-water');
  await page.mouse.wheel(0, -600);
  await page.mouse.move(400, 200);
  await page.mouse.down();
  await page.mouse.move(400, 340, { steps: 8 });
  await page.mouse.up();
  await tick(120);
  await capture('18-shoreline-close-up');
  await page.mouse.move(400, 340);
  await page.mouse.down();
  await page.mouse.move(400, 200, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, 600);
  await tick(120);
  // Oblique context, same viewport and normal orbit controller; no camera override.
  await page.evaluate(() => {
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(400, 0, 440);
  });
  await tick(160);
  await page.mouse.move(200, 180);
  await page.mouse.down();
  await page.mouse.move(396, 180, { steps: 12 });
  await page.mouse.up();
  await tick(180);
  await page.evaluate(async () => {
    await window.__renderScene!.metadata.inspectDistrict({ x: 400, z: 440 });
  });
  await capture('14-oblique-coastal-context');
  if (process.env.CAPTURE_M3_REFINEMENT === '1') {
    const runtime = await page.evaluate(() => {
      const s = window.__renderScene!,
        e = s.getEngine();
      return {
        userAgent: navigator.userAgent,
        gpu: (e as unknown as { getGlInfo: () => unknown }).getGlInfo(),
        viewport: { width: e.getRenderWidth(), height: e.getRenderHeight() },
        coast: s.meshes
          .filter((m) => m.name.startsWith('shared geography /'))
          .map((m) => ({
            name: m.name,
            vertices: m.getTotalVertices(),
            triangles: m.getTotalIndices() / 3,
          })),
        notes:
          'Software-rendered fixed-viewport inspection, manually stepped simulation and framebuffer rendering; not hardware or native-FPS acceptance.',
      };
    });
    await writeFile(
      'artifacts/milestone3-refinement/final-runtime.json',
      JSON.stringify(
        { browser: page.context().browser()!.version(), ...runtime },
        null,
        2,
      ),
    );
  }

  expect(
    await page.evaluate(() =>
      window.__renderScene!.getMeshByName('city distant landform')!.isEnabled(),
    ),
  ).toBe(false);
  expect(
    await page.evaluate(() =>
      window
        .__renderScene!.getMeshByName(
          'shared geography / batched coastal stones',
        )!
        .getTotalVertices(),
    ),
  ).toBe(16640);
  expect(errors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
