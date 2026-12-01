import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

test('pause map, real female outfit/cap preview, save, world replacement and reload', async ({
  page,
}) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 320, height: 240 });
  page.setDefaultTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  let capAvailable = false;
  await page.route('**/assets/characters/graduation-cap.glb', async (route) => {
    if (!capAvailable)
      await route.fulfill({ status: 503, body: 'Test accessory outage' });
    else await route.continue();
  });
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await enterCity(page);
  await page.waitForFunction(() => !!window.__CODEVERSE__, undefined, {
    timeout: 240000,
  });
  console.log('character flow: open map');
  await page.getByRole('button', { name: /Open city map/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'City street map' }),
  ).toBeVisible();
  const before = await page.evaluate(() => ({
    x: window.__CODEVERSE__!.x,
    z: window.__CODEVERSE__!.z,
    city: window.__CODEVERSE__!.city,
  }));
  await page.keyboard.press('w');
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({
    x: window.__CODEVERSE__!.x,
    z: window.__CODEVERSE__!.z,
    city: window.__CODEVERSE__!.city,
  }));
  expect(after).toEqual(before);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  console.log('character flow: go home');
  await page
    .getByRole('button', { name: 'Character / Home', exact: true })
    .click();
  await page.setViewportSize({ width: 800, height: 600 });
  const home = page.getByRole('dialog', { name: 'Character home' });
  await expect(home).toBeVisible();
  console.log('character flow: female preview');
  await home.getByRole('button', { name: /Female City resident/ }).click();
  await expect(
    home.getByRole('button', { name: /Belted city jacket/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(
    () =>
      !!window.__renderScene?.meshes.some(
        (m) =>
          m.name.includes('home-avatar:') &&
          m.material?.name === 'f007_body' &&
          m.isEnabled(),
      ),
  );
  await home.getByRole('button', { name: 'Headwear', exact: true }).click();
  await home.getByRole('button', { name: /Graduation cap/ }).click();
  await expect(home.getByRole('alert')).toBeVisible();
  await expect(
    home.getByRole('button', { name: 'Save outfit', exact: true }),
  ).toBeDisabled();
  capAvailable = true;
  await home
    .getByRole('button', { name: 'Retry preview', exact: true })
    .click();

  await expect(
    home.getByRole('button', { name: 'Save outfit', exact: true }),
  ).toBeEnabled();
  await page.waitForFunction(() =>
    window.__renderScene!.meshes.some(
      (m) => m.name.includes('home-cap:') && m.isEnabled(),
    ),
  );
  const sample = () =>
    page.evaluate(() => {
      const s = window.__renderScene!;
      return {
        textures: s.textures.length,
        materials: s.materials.length,
        skeletons: s.skeletons.length,
        animations: s.animationGroups.length,
      };
    });
  const warm = await sample();
  for (let i = 0; i < 3; i++) {
    await home.getByRole('button', { name: /No headwear/ }).click();
    await expect(
      home.getByRole('button', { name: 'Save outfit', exact: true }),
    ).toBeEnabled();
    await home.getByRole('button', { name: /Graduation cap/ }).click();
    await expect(
      home.getByRole('button', { name: 'Save outfit', exact: true }),
    ).toBeEnabled();
  }
  expect(await sample()).toEqual(warm);
  await home
    .getByRole('button', { name: 'Outfit presets', exact: true })
    .click();
  for (const [character, outfit, material] of [
    ['Male City resident', 'Summer layers', 'm002_body'],
    ['Female City resident', 'Office tailoring', 'f004_body'],
    ['Female City resident', 'Belted city jacket', 'f007_body'],
  ]) {
    await home.getByRole('button', { name: character, exact: true }).click();
    await home.getByRole('button', { name: new RegExp(outfit) }).click();
    await expect(
      home.getByRole('button', { name: 'Save outfit', exact: true }),
    ).toBeEnabled();
    expect(
      await page.evaluate(
        (mat) =>
          window.__renderScene!.meshes.some(
            (m) =>
              m.isEnabled() &&
              m.name.includes('home-avatar:') &&
              m.material?.name === mat,
          ),
        material,
      ),
    ).toBe(true);
  }
  expect(await sample()).toEqual(warm);
  console.log(
    'home rendering',
    await page.evaluate(() => {
      const s = window.__renderScene!;
      return {
        activeMeshes: s.getActiveMeshes().length,
        activeIndices: s.getActiveIndices(),
      };
    }),
  );

  // Optional private inspection, never a committed capture gallery.
  if (process.env.CHARACTER_INSPECT === '1') {
    await page.waitForFunction(
      () => window.__renderScene!.isReady(),
      undefined,
      { timeout: 120000 },
    );
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          window.__renderScene!.onAfterRenderObservable.addOnce(() =>
            setTimeout(r, 1000),
          ),
        ),
    );
    await page.evaluate(() =>
      window.__renderScene!.getEngine().stopRenderLoop(),
    );
    await page.screenshot({
      path: '.cache/character-audit/home.png',
      timeout: 120000,
    });
    await page.evaluate(() => {
      const s = window.__renderScene!;
      s.getEngine().runRenderLoop(() => s.render());
    });
  }
  await home.getByRole('button', { name: /Enter city|Save & return/ }).click();
  await expect(home).toHaveCount(0);
  const equipped = () =>
    page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .getChildMeshes()
        .filter((m) => m.isEnabled())
        .map((m) => ({ name: m.name, material: m.material?.name })),
    );
  expect((await equipped()).some((m) => m.material === 'f007_body')).toBe(true);
  expect((await equipped()).some((m) => m.name.includes('player-cap:'))).toBe(
    true,
  );
  await page.keyboard.down('w');
  await page.waitForFunction(
    (z) => Math.abs(window.__CODEVERSE__!.z - z) > 0.4,
    before.z,
    { timeout: 120000 },
  );
  await page.keyboard.up('w');
  await page.waitForFunction(() =>
    window.__renderScene!.lights.some((light) =>
      light
        .getShadowGenerator()
        ?.getShadowMap()
        ?.renderList?.some(
          (mesh) =>
            mesh.name.includes('player-avatar:') &&
            mesh.material?.name === 'f007_body',
        ),
    ),
  );
  console.log('character flow: reload');
  await page.setViewportSize({ width: 320, height: 240 });
  // Module/asset loading can outlast navigation's load event under SwiftShader.
  // The actual new game's readiness is asserted separately below.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 240000 });
  await enterCity(page);
  await page.waitForFunction(() => !!window.__CODEVERSE__, undefined, {
    timeout: 240000,
  });
  expect((await equipped()).some((m) => m.material === 'f007_body')).toBe(true);
  expect((await equipped()).some((m) => m.name.includes('player-cap:'))).toBe(
    true,
  );
  await page.getByRole('button', { name: /Open city map/ }).click();
  await page.getByRole('button', { name: /Resume/ }).click();
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(18, 0, 23.6),
  );
  await page.waitForFunction(() => window.__CODEVERSE__!.nearVehicle);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__CODEVERSE__!.driving);
  await page.keyboard.press('v');
  await page.keyboard.press('v');
  await page.waitForFunction(
    () => window.__CODEVERSE__!.cameraView === 'Cockpit',
  );
  await page.waitForFunction(() => {
    // glTF __root__ is an empty mesh; only rendered cap primitives occlude.
    const cap = window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .getChildMeshes()
      .filter(
        (m) =>
          m.isEnabled() &&
          m.name.includes('player-cap:') &&
          m.getTotalVertices() > 0,
      );
    return cap.length === 3 && cap.every((m) => !m.isVisible);
  });
  await page.keyboard.press('e');
  await page.waitForFunction(() => !window.__CODEVERSE__!.driving);
  expect(errors).toEqual([]);
  console.log('character resource warm', warm, 'equipped', await equipped());
});
