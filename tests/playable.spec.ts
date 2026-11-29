import { expect, test } from '@playwright/test';

test('in-world opening, native walking, vehicle cameras and menu pause', async ({
  page,
}) => {
  test.setTimeout(
    process.env.PLAYWRIGHT_SOFTWARE_RENDERING === '1' ? 900_000 : 240_000,
  );
  const software = process.env.PLAYWRIGHT_SOFTWARE_RENDERING === '1';
  page.setDefaultTimeout(software ? 300_000 : 180_000);
  // Preserve native controller/animation timing; reduce raster work only for
  // software CI. Hardware camera checks retain their existing viewport.
  await page.setViewportSize(
    software ? { width: 192, height: 144 } : { width: 384, height: 288 },
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(r.url()));
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await expect(page.getByRole('button', { name: 'Skip intro' })).toBeVisible();
  // On software rendering the cinematic can finish between visibility and
  // Playwright's two-frame stable-click check. Accept its actual menu outcome,
  // not a forced DOM click or a three-minute retry on a retired intro button.
  await page
    .getByRole('button', { name: 'Skip intro' })
    .click({ timeout: 10_000 })
    .catch(async () => {
      await expect(
        page.getByRole('button', { name: 'Play', exact: true }),
      ).toBeVisible();
    });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Enter city', exact: true }).click();
  await page.waitForFunction(() => !!window.__CODEVERSE__);
  await expect(
    page.getByRole('meter', { name: 'Player health' }),
  ).toHaveAttribute('aria-valuenow', '100');
  console.log(
    'native flow: walk',
    await page.evaluate(() => window.__CODEVERSE__),
  );
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__CODEVERSE__!.z < 17.5);
  expect((await page.evaluate(() => window.__CODEVERSE__))!.motion).toBe(
    'Walk',
  );
  await page.keyboard.up('w');
  console.log('native flow: bench');
  // Context/pose integration at a real authored bench; use native E, never a
  // test-only sit method. Positioning isolates interaction, not route acceptance.
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(-16, 0, 38.4),
  );
  await page.evaluate(() => {
    window.__renderScene!.getTransformNodeByName(
      'player-controller',
    )!.rotation.y = Math.PI;
  });
  await page.waitForFunction(
    () =>
      window.__CODEVERSE__!.interactionLabel === 'Sit' &&
      !window.__CODEVERSE__!.interactionDisabled,
  );
  await page.keyboard.press('e');
  await page.waitForFunction(
    () =>
      window.__CODEVERSE__!.seated &&
      window.__CODEVERSE__!.motion === 'SitBench' &&
      !window.__CODEVERSE__!.interactionDisabled,
  );
  const seated = await page.evaluate(() => {
    const s = window.__renderScene!,
      p = s.getTransformNodeByName('player-controller')!;
    return { x: p.position.x, z: p.position.z, enabled: p.isEnabled() };
  });
  await page.waitForFunction(
    () =>
      Math.abs(
        window.__renderScene!.getTransformNodeByName('Bip01')!.position.y -
          0.53,
      ) < 0.04,
  );
  expect(seated.enabled).toBe(true);
  expect(seated.x).toBeCloseTo(-16, 1);
  expect(seated.z).toBeCloseTo(37, 1);
  await page.keyboard.press('e');
  await page.waitForFunction(() => !window.__CODEVERSE__!.seated);
  // Place the controller beside its actual parked car to isolate camera/seat
  // integration. This is explicitly not a native traversal or visual-art test.
  await page.evaluate(() =>
    window
      .__renderScene!.transformNodes.find(
        (n) => n.name === 'player-controller',
      )!
      .position.set(18, 0, 23.6),
  );
  console.log('native flow: vehicle');
  await page.waitForFunction(() => window.__CODEVERSE__!.nearVehicle);
  await page.keyboard.press('e');
  await page.waitForFunction(
    () =>
      window.__CODEVERSE__!.driving &&
      window.__CODEVERSE__!.cameraView === 'Chase',
  );
  await page.keyboard.press('v');
  await page.waitForFunction(
    () => window.__CODEVERSE__!.cameraView === 'Close chase',
  );
  await page.keyboard.press('v');
  await page.waitForFunction(
    () => window.__CODEVERSE__!.cameraView === 'Cockpit',
  );
  await page.waitForFunction(() => {
    const c = window.__renderScene!.activeCamera!,
      v = window.__CODEVERSE__!.city.vehicles.find((v) => v.occupied)!;
    return Math.abs(c.position.x - v.x - 0.5) < 0.025;
  });
  expect(
    await page.evaluate(() =>
      window
        .__renderScene!.transformNodes.find(
          (n) => n.name === 'player-controller',
        )!
        .isEnabled(),
    ),
  ).toBe(true);
  const neutral = await page.evaluate(() => {
    const scene = window.__renderScene!,
      g = scene.animationGroups.find((g) => g.name === 'Sit')!;
    const hand = scene.transformNodes.find(
      (n) =>
        n.name === 'Bip01 L Hand' &&
        n.isDescendantOf(scene.getTransformNodeByName('player-controller')!),
    )!;
    return {
      hand: hand.getAbsolutePosition().asArray(),
      frame: g.animatables[0].masterFrame,
      to: g.to,
    };
  });
  expect(neutral.frame).toBeCloseTo(neutral.to / 2, 0);
  await page.keyboard.down('d');
  await page.waitForFunction((initial) => {
    const scene = window.__renderScene!,
      hand = scene.transformNodes.find(
        (n) =>
          n.name === 'Bip01 L Hand' &&
          n.isDescendantOf(scene.getTransformNodeByName('player-controller')!),
      )!;
    return hand
      .getAbsolutePosition()
      .asArray()
      .some((v, i) => Math.abs(v - initial[i]) > 0.02);
  }, neutral.hand);
  await page.keyboard.up('d');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__CODEVERSE__!.speed > 2);
  await page.keyboard.up('w');
  await page.keyboard.down(' ');
  await page.waitForFunction(() => window.__CODEVERSE__!.speed < 0.3);
  await page.keyboard.up(' ');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('navigation', { name: 'Main menu' }),
  ).toBeVisible();
  const stopped = await page.evaluate(() => ({
    x: window.__CODEVERSE__!.x,
    z: window.__CODEVERSE__!.z,
  }));
  await page.waitForTimeout(500);
  const current = await page.evaluate(() => ({
    x: window.__CODEVERSE__!.x,
    z: window.__CODEVERSE__!.z,
  }));
  expect(Math.hypot(current.x - stopped.x, current.z - stopped.z)).toBeLessThan(
    0.01,
  );
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.keyboard.press('e');
  await page.waitForFunction(() => !window.__CODEVERSE__!.driving);
  expect(errors).toEqual([]);
});
