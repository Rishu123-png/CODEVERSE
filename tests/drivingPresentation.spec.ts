import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

// Presentation/ownership inspection, not a native-FPS benchmark. The actual
// controller receives normal keys; only the initial player approach is staged.
test('actual moving vehicle, three camera modes and safe exit handoff render', async ({
  page,
}) => {
  test.setTimeout(900000);
  page.setDefaultTimeout(180000);
  await page.setViewportSize({ width: 960, height: 640 });
  const errors: string[] = [];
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
  const tick = (count = 5) =>
    page.evaluate((n) => {
      const s = window.__renderScene!,
        e = s.getEngine(),
        old = e.getDeltaTime;
      e.getDeltaTime = () => 50;
      try {
        for (let i = 0; i < n; i++)
          s.onBeforeAnimationsObservable.notifyObservers(s);
      } finally {
        e.getDeltaTime = old;
      }
    }, count);
  await tick(180);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(18, 0, 23.6),
  );
  await tick();
  await page.keyboard.press('e');
  await tick(40);
  expect(await page.evaluate(() => window.__CODEVERSE__!.driving)).toBe(true);
  expect(await page.evaluate(() => window.__CODEVERSE__!.cameraView)).toBe(
    'Chase',
  );
  await page.keyboard.down('w');
  await tick(18);
  await page.keyboard.up('w');
  expect(
    await page.evaluate(() => window.__CODEVERSE__!.speed),
  ).toBeGreaterThan(1);
  const captures: object[] = [];
  const capture = async (name: string) => {
    if (process.env.CAPTURE_M3_REFINEMENT !== '1') return;
    await mkdir('artifacts/milestone3-refinement', { recursive: true });
    await page.evaluate(() => {
      const s = window.__renderScene!,
        e = s.getEngine(),
        old = e.getDeltaTime;
      e.getDeltaTime = () => 50;
      try {
        for (let i = 0; i < 3; i++) {
          e.beginFrame();
          try {
            s.render();
          } finally {
            e.endFrame();
          }
        }
      } finally {
        e.getDeltaTime = old;
      }
    });
    const state = await page.evaluate(() => {
      const d = window.__CODEVERSE__!;
      return {
        speed: d.speed,
        view: d.cameraView,
        driving: d.driving,
        x: d.x,
        z: d.z,
        health: d.health,
      };
    });
    captures.push({ name, ...state });
    await page.screenshot({
      path: `artifacts/milestone3-refinement/${name}.png`,
      timeout: 180000,
    });
  };
  await capture('20-actual-moving-vehicle');
  await page.keyboard.down(' ');
  await tick(100);
  await page.keyboard.up(' ');
  expect(await page.evaluate(() => window.__CODEVERSE__!.speed)).toBeLessThan(
    0.3,
  );
  await page.keyboard.press('v');
  await tick(80);
  expect(await page.evaluate(() => window.__CODEVERSE__!.cameraView)).toBe(
    'Close chase',
  );
  await capture('21-close-chase-camera');
  await page.keyboard.press('v');
  await tick(80);
  expect(await page.evaluate(() => window.__CODEVERSE__!.cameraView)).toBe(
    'Cockpit',
  );
  await capture('22-cockpit-camera');
  await page.keyboard.press('Escape');
  await tick(5);
  await expect(
    page.getByRole('navigation', { name: 'Main menu', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  // No simulation tick between Continue, the restored prompt and immediate E.
  await expect(
    page.getByRole('button', { name: 'Exit vehicle', exact: true }),
  ).toBeEnabled();
  await page.keyboard.press('e');
  await tick(80);
  expect(await page.evaluate(() => window.__CODEVERSE__!.driving)).toBe(false);
  expect(
    await page.evaluate(() =>
      window
        .__renderScene!.activeCamera!.position.asArray()
        .every(Number.isFinite),
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  if (process.env.CAPTURE_M3_REFINEMENT === '1')
    await writeFile(
      'artifacts/milestone3-refinement/driving-presentation.json',
      JSON.stringify(
        {
          viewport: { width: 960, height: 640 },
          captures,
          errors,
          notes:
            'Actual uncropped browser frames with normal input handlers and bounded 50ms manual simulation/render steps; NOT native-time/FPS evidence. Vehicle approach staged, not a completed native approach journey.',
        },
        null,
        2,
      ),
    );
});
