import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
// Decode the actual browser screenshot, not a synthetic render. Reject a lost/
// cleared software framebuffer even if the HUD and controller are still alive.
const { PNG } = createRequire(import.meta.url)('pngjs') as {
  PNG: {
    sync: {
      read(bytes: Buffer): { width: number; height: number; data: Buffer };
    };
  };
};

test('fitted separates, both rigs, failure rollback, persistence, studio cycles and gameplay', async ({
  page,
}) => {
  test.setTimeout(1_800_000);
  page.setDefaultTimeout(180_000);
  await page.setViewportSize({ width: 320, height: 240 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  let wardrobeAvailable = false;
  await page.route(
    '**/assets/characters/fitted-wardrobe.glb',
    async (route) => {
      if (!wardrobeAvailable)
        await route.fulfill({
          status: 503,
          body: 'Deliberate fitted-garment outage',
        });
      else await route.continue();
    },
  );
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await enterCity(page);
  await page.waitForFunction(() => !!window.__CODEVERSE__, undefined, {
    timeout: 240000,
  });
  const capture = async (name: string) => {
    if (process.env.CAPTURE_MILESTONE2 !== '1') return;
    await page.setViewportSize({ width: 960, height: 640 });
    await page.waitForFunction(
      () => window.__renderScene!.isReady(),
      undefined,
      { timeout: 240000 },
    );
    let rendered = false;
    for (let attempt = 0; attempt < 3 && !rendered; attempt++) {
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const scene = window.__renderScene!;
            let frames = 0;
            const observer = scene.onAfterRenderObservable.add(() => {
              if (++frames < 3) return;
              scene.onAfterRenderObservable.remove(observer);
              scene.getEngine().stopRenderLoop();
              resolve();
            });
          }),
      );
      try {
        const bytes = await page.screenshot({
          path: `artifacts/milestone2/${name}.png`,
          timeout: 180000,
        });
        const image = PNG.sync.read(bytes);
        let lit = 0,
          samples = 0;
        for (let y = 100; y < image.height - 160; y += 8)
          for (let x = 210; x < image.width - 210; x += 8) {
            const p = (y * image.width + x) * 4;
            if (
              Math.max(image.data[p], image.data[p + 1], image.data[p + 2]) > 16
            )
              lit++;
            samples++;
          }
        rendered = lit / samples > 0.2;
      } finally {
        await page.evaluate(() => {
          const s = window.__renderScene!;
          s.getEngine().runRenderLoop(() => s.render());
        });
      }
    }
    expect(rendered, `Actual scene framebuffer missing in ${name}`).toBe(true);
    await page.setViewportSize({ width: 320, height: 240 });
    console.log('captured', name);
  };
  const home = page.getByRole('dialog', { name: 'Character home' });
  const ready = async () => {
    await expect(
      home.getByRole('button', { name: 'Save outfit', exact: true }),
    ).toBeEnabled();
    await expect(home.getByRole('alert')).toHaveCount(0);
  };
  const open = async () => {
    await page.getByRole('button', { name: /Open city map/ }).click();
    await page
      .getByRole('button', { name: 'Character / Home', exact: true })
      .click();
    await ready();
  };
  const category = async (name: string) =>
    home
      .getByRole('button', { name: new RegExp('^' + name + '( |$)') })
      .click();
  const counts = () =>
    page.evaluate(() => {
      const s = window.__renderScene!;
      return {
        meshes: s.meshes.length,
        materials: s.materials.length,
        textures: s.textures.length,
        skeletons: s.skeletons.length,
        animations: s.animationGroups.length,
      };
    });
  await open();
  console.log('m2 flow: fitting failure');
  await category('Upper body');
  await category('Utility gilet');
  await expect(home.getByRole('alert')).toBeVisible();
  await expect(
    home.getByRole('button', { name: 'Save outfit', exact: true }),
  ).toBeDisabled();
  wardrobeAvailable = true;
  await category('Retry preview');
  await ready();
  await category('Lower body');
  await category('Fitted cargo trousers');
  await ready();
  await category('Shoes');
  await category('Chelsea boots');
  await ready();
  await category('Accessories');
  await category('Smart glasses');
  await ready();
  await category('Headwear');
  await home.getByRole('button', { name: /Graduation cap/ }).click();
  await ready();
  console.log('m2 flow: all fitted items loaded');
  await category('Shoes');
  await capture('05-footwear-and-accessories');
  const inspectRig = async () =>
    expect(
      await page.evaluate(() => {
        const s = window.__renderScene!,
          body = s.meshes.find(
            (m) =>
              m.isEnabled() &&
              m.name.startsWith('home-avatar:') &&
              m.material?.name.endsWith('_body'),
          )!;
        const garments = s.meshes.filter(
          (m) => m.name.startsWith('home-wear:') && m.isEnabled(),
        );
        return (
          garments.length === 12 &&
          garments.every((m) => m.skeleton === body.skeleton)
        );
      }),
    ).toBe(true);
  await inspectRig();
  const warm = await counts();
  for (let i = 0; i < 3; i++) {
    for (const gender of ['Female City resident', 'Male City resident']) {
      await category(gender);
      await ready();
      await inspectRig();
      await category('Upper body');
      await category('Original jacket');
      await ready();
      await category('Utility gilet');
      await ready();
      await category('Shoes');
      await category('Original footwear');
      await ready();
      await category('Chelsea boots');
      await ready();
    }
    expect(await counts()).toEqual(warm);
  }
  console.log('m2 stable wardrobe counts', warm);
  await category('Lower body');
  await capture('04-clothing-equipped');
  await home.getByRole('button', { name: /Enter city|Save & return/ }).click();
  await expect(home).toHaveCount(0);
  const worldFitted = async () => {
    await page.waitForFunction(
      () =>
        window.__renderScene!.meshes.filter(
          (m) => m.name.startsWith('player-wear:') && m.isEnabled(),
        ).length === 12,
    );
  };
  await worldFitted();
  await page.evaluate(
    () =>
      (window.__renderScene!.getTransformNodeByName(
        'player-controller',
      )!.rotation.y = 0),
  );
  await page.mouse.move(170, 90);
  await page.mouse.wheel(0, -450);
  await page.waitForTimeout(500);
  await capture('01-male-gameplay');
  const before = (await page.evaluate(() => window.__CODEVERSE__))!;
  await page.keyboard.down('w');
  await page.waitForFunction(
    (z) => Math.abs(window.__CODEVERSE__!.z - z) > 0.4,
    before.z,
  );
  await page.keyboard.up('w');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.__CODEVERSE__!.motion === 'Run');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await open();
  await category('Female City resident');
  await ready();
  await inspectRig();
  await capture('03-customization-studio');
  await home.getByRole('button', { name: /Enter city|Save & return/ }).click();
  await expect(home).toHaveCount(0);
  await worldFitted();
  await page.evaluate(
    () =>
      (window.__renderScene!.getTransformNodeByName(
        'player-controller',
      )!.rotation.y = 0),
  );
  await capture('02-female-gameplay');
  // Gameplay between studio visits admits/streams real residents. Their
  // asynchronous source loads can settle during the next paused visit, so a
  // whole-scene equality here confounds NPC admission with wardrobe ownership.
  // Keep the strict whole-scene checks above (continuous paused fitting cycles)
  // and compare all player/studio-owned resources across these gameplay visits.
  const appearanceCounts = () =>
    page.evaluate(() => {
      const s = window.__renderScene!;
      const meshes = s.meshes.filter((m) =>
        /^(home|player)-(avatar|wear|cap|glasses):/.test(m.name),
      );
      const materials = new Set(
        meshes.flatMap((m) => (m.material ? [m.material] : [])),
      );
      const nodes = new Set(
        s.transformNodes.filter((n) => /^(home|player)-avatar:/.test(n.name)),
      );
      return {
        meshes: meshes.length,
        materials: materials.size,
        textures: new Set([...materials].flatMap((m) => m.getActiveTextures()))
          .size,
        skeletons: new Set(
          meshes.flatMap((m) => (m.skeleton ? [m.skeleton] : [])),
        ).size,
        animations: s.animationGroups.filter((g) =>
          g.targetedAnimations.some((a) => nodes.has(a.target)),
        ).length,
      };
    });
  for (let i = 0; i < 2; i++) {
    await open();
    const count = await appearanceCounts();
    expect(count.meshes).toBeGreaterThan(12);
    expect(count.skeletons).toBeGreaterThan(0);
    expect(count.animations).toBeGreaterThan(0);
    await category('Save outfit');
    await ready();
    await category('Cancel / return');
    await expect(home).toHaveCount(0);
    await open();
    expect(await appearanceCounts()).toEqual(count);
    await category('Cancel / return');
    await expect(home).toHaveCount(0);
  }
  console.log('m2 flow: reload');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 240000 });
  await enterCity(page);
  await page.waitForFunction(() => !!window.__CODEVERSE__, undefined, {
    timeout: 240000,
  });
  await worldFitted();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('codeverse:character:v1')!),
    ),
  ).toMatchObject({
    outfit: 'female-default',
    upper: 'utility-vest',
    lower: 'cargo',
    shoes: 'chelsea',
    glasses: true,
    cap: true,
  });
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
  await page.waitForFunction(
    () => window.__CODEVERSE__!.cameraView === 'Close chase',
  );
  await page.keyboard.press('v');
  await page.waitForFunction(
    () => window.__CODEVERSE__!.cameraView === 'Cockpit',
  );
  await page.waitForFunction(() => {
    const headwear = window.__renderScene!.meshes.filter(
      (m) =>
        m.isEnabled() &&
        /player-cap:|player-glasses:/.test(m.name) &&
        m.getTotalVertices() > 0,
    );
    return headwear.length > 3 && headwear.every((m) => !m.isVisible);
  });
  await page.keyboard.press('e');
  await page.waitForFunction(() => !window.__CODEVERSE__!.driving);
  await page.waitForFunction(() =>
    window
      .__renderScene!.meshes.filter(
        (m) =>
          m.isEnabled() &&
          /player-cap:|player-glasses:/.test(m.name) &&
          m.getTotalVertices() > 0,
      )
      .every((m) => m.isVisible),
  );
  await page.keyboard.press('r');
  await page.waitForFunction(() => window.__CODEVERSE__!.z === 18);
  await capture('08-representative-gameplay');
  // Evidence uses the actual scene/controller; these two environmental positions
  // are staged, not presented as a native traversal or performance benchmark.
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(-29, 0, -12),
  );
  await page.mouse.move(30, 100);
  await page.mouse.down();
  await page.mouse.move(420, 100, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await capture('06-building-frontage');
  await page.keyboard.press('r');
  await page.waitForFunction(() => window.__CODEVERSE__!.z === 18);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(-10, 0, 11),
  );
  await page.mouse.move(40, 110);
  await page.mouse.down();
  await page.mouse.move(230, 120, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await capture('07-vegetation-and-lighting');
  expect(errors).toEqual([]);
});
