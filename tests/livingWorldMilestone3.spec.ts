import { expect, test } from '@playwright/test';
import { enterCity } from './enterCity';
import { createRequire } from 'node:module';
const { PNG } = createRequire(import.meta.url)('pngjs') as {
  PNG: {
    sync: {
      read(bytes: Buffer): { width: number; height: number; data: Buffer };
    };
  };
};
const evidence = process.env.CAPTURE_MILESTONE3 === '1';
test.use({
  video: evidence ? { mode: 'on', size: { width: 640, height: 426 } } : 'off',
});
test('M3 real entry, resident conversation/navigation, pause, checkpoint, restart and device loss recovery', async ({
  page,
}) => {
  test.setTimeout(1_800_000);
  page.setDefaultTimeout(240000);
  await page.setViewportSize({ width: 320, height: 240 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'ready', {
    timeout: 240000,
  });
  const capture = async (name: string) => {
    if (!evidence) return;
    await page.setViewportSize({ width: 960, height: 640 });
    await page.waitForFunction(() => window.__renderScene!.isReady());
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const scene = window.__renderScene!,
            engine = scene.getEngine();
          let frames = 0;
          const loops = [...engine.activeRenderLoops];
          window.__resumeEvidence = () => {
            loops.forEach((loop) => engine.runRenderLoop(loop));
            delete window.__resumeEvidence;
          };
          const o = scene.onAfterRenderObservable.add(() => {
            if (++frames < 3) return;
            scene.onAfterRenderObservable.remove(o);
            engine.stopRenderLoop();
            resolve();
          });
        }),
    );
    try {
      const bytes = await page.screenshot({
        path: `artifacts/milestone3/${name}.png`,
        timeout: 180000,
      });
      const im = PNG.sync.read(bytes);
      let lit = 0,
        n = 0;
      for (let y = 100; y < im.height - 160; y += 8)
        for (let x = 210; x < im.width - 210; x += 8) {
          const p = (y * im.width + x) * 4;
          if (Math.max(im.data[p], im.data[p + 1], im.data[p + 2]) > 16) lit++;
          n++;
        }
      expect(lit / n, 'Nonblank actual framebuffer').toBeGreaterThan(0.2);
    } finally {
      await page.evaluate(() => window.__resumeEvidence?.());
      await page.setViewportSize({ width: 320, height: 240 });
    }
    console.log('M3 captured', name);
  };
  await capture('01-main-menu');
  await enterCity(page);
  console.log('M3 entry passed');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.waitForFunction(() => !!window.__CODEVERSE__);
  const start = (await page.evaluate(() => window.__CODEVERSE__))!;
  await page.keyboard.down('w');
  await page.waitForFunction(
    (z) => Math.abs(window.__CODEVERSE__!.z - z) > 0.4,
    start.z,
  );
  await page.keyboard.down('Shift');
  await page.waitForFunction(() => window.__CODEVERSE__!.motion === 'Run');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await capture('02-initial-gameplay');
  // Isolate interaction integration at an actual live actor, not a claimed native trip.
  await page.evaluate(() => {
    const a = window.__CODEVERSE__!.city.pedestrians.find((a) => a.id === 0)!;
    const p =
      window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(a.x, 0, a.z + 1.65);
    p.rotation.y = Math.PI;
  });
  await page.waitForFunction(() =>
    window.__CODEVERSE__!.interactionLabel?.startsWith('Talk to'),
  );
  await page.keyboard.press('e');
  const conversation = page.getByRole('dialog', {
    name: 'Resident conversation',
  });
  await expect(conversation).toBeVisible();
  // React receives the session event immediately; scene diagnostics are a
  // frame snapshot and must be awaited separately on a software renderer.
  await page.waitForFunction(() =>
    window.__CODEVERSE__!.city.pedestrians.some(
      (a) => a.state === 'conversing',
    ),
  );
  await capture('03-resident-interaction');
  await conversation
    .getByRole('button', { name: 'Ask about this neighbourhood' })
    .click();
  await expect(
    conversation.getByRole('button', { name: /^Mark .+ on map$/ }),
  ).toBeVisible();
  await conversation.getByRole('button', { name: /^Mark .+ on map$/ }).click();
  await expect(conversation).toHaveCount(0);
  console.log('M3 resident flow and directions passed');
  const actor = await page.evaluate(() => {
    const a = window.__CODEVERSE__!.city.pedestrians.find((a) => a.id === 0)!;
    return { x: a.x, z: a.z };
  });
  await page.waitForFunction((p) => {
    const a = window.__CODEVERSE__!.city.pedestrians.find((a) => a.id === 0)!;
    return Math.hypot(a.x - p.x, a.z - p.z) > 0.1;
  }, actor);
  await page.getByRole('button', { name: /Open city map/ }).click();
  const map = page.getByRole('dialog', { name: 'City street map' });
  await expect(map).toBeVisible();
  await expect(
    map.getByRole('button', { name: 'Clear waypoint' }),
  ).toBeVisible();
  const pausedClock = await page.evaluate(
    () => window.__CODEVERSE__!.city.clock,
  );
  await page.keyboard.press('w');
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__CODEVERSE__!.city.clock)).toBe(
    pausedClock,
  );
  await map.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await capture('04-live-world-map');
  await map.getByRole('button', { name: /Resume/ }).click();
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('navigation', { name: 'Main menu', exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('codeverse:exploration:v1')!),
  );
  expect(saved.version).toBe(1);
  const old = await page.evaluateHandle(() => window.__renderScene!);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByRole('button', { name: 'Restart graphics session', exact: true })
    .click();
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'ready', {
    timeout: 240000,
  });
  expect(await old.evaluate((s) => s.isDisposed)).toBe(true);
  await old.dispose();
  await expect(page.locator('canvas')).toHaveCount(1);
  await enterCity(page);
  await page.waitForFunction(
    (p) =>
      Math.hypot(window.__CODEVERSE__!.x - p.x, window.__CODEVERSE__!.z - p.z) <
      0.1,
    saved,
  );
  console.log('M3 checkpoint and clean restart passed');
  // Shared coastline context remains outside the unchanged playable city bounds.
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(0, 0, 451.5),
  );
  // Native orbit/zoom inputs; then settle the real controller at bounded
  // simulation steps without claiming this staged move as a native journey.
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(30, 40);
    await page.mouse.down();
    await page.mouse.move(290, i === 0 ? 140 : 40, { steps: 8 });
    await page.mouse.up();
  }
  await page.mouse.wheel(0, 750);
  await page.evaluate(() => {
    const s = window.__renderScene!,
      e = s.getEngine(),
      dt = e.getDeltaTime;
    e.getDeltaTime = () => 50;
    try {
      for (let i = 0; i < 200; i++)
        s.onBeforeAnimationsObservable.notifyObservers(s);
    } finally {
      e.getDeltaTime = dt;
    }
  });
  await capture('05-coastal-city-edge');
  const supported = await page
    .locator('canvas')
    .evaluate((c: HTMLCanvasElement) => {
      const e = c.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      e?.loseContext();
      return !!e;
    });
  expect(supported).toBe(true);
  await expect(page.getByRole('alert')).toContainText('context was lost');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: /Retry initialization/ }).click();
  await expect(page.locator('main')).toHaveAttribute('data-phase', 'ready', {
    timeout: 240000,
  });
  await expect(page.locator('canvas')).toHaveCount(1);
  await enterCity(page);
  await page.keyboard.press('w');
  expect(errors).toEqual([]);
  console.log('M3 loss/retry and third-session entry passed');
});
