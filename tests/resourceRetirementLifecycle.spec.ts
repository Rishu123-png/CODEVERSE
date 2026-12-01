import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

// Deliberate district inspection is an ownership/lifecycle probe, NOT a
// continuous-drive, gameplay-distance or native-performance acceptance test.
test('retired capture inputs release and restart/context loss retire the old scene and engine', async ({
  page,
}) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 192, height: 240 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await enterCity(page);
  const inspect = await page.evaluate(async () => {
    const scene = window.__renderScene!,
      engine = scene.getEngine();
    const loops = [...engine.activeRenderLoops];
    engine.stopRenderLoop();
    try {
      const before = scene.reflectionProbes![0].renderList!.length;
      await scene.metadata.inspectDistrict({ x: -320, z: -320 });
      const after = scene.reflectionProbes![0].renderList!;
      return {
        before,
        after: after.length,
        disposed: after.filter((m) => m.isDisposed()).length,
        failed: scene.metadata.streaming().failed,
      };
    } finally {
      for (const loop of loops) engine.runRenderLoop(loop);
    }
  });
  console.log('capture retirement', JSON.stringify(inspect));
  expect(inspect.after).toBeLessThan(inspect.before);
  expect(inspect.disposed).toBe(0);
  expect(inspect.failed).toEqual([]);
  const old = await page.evaluateHandle(() => {
    const scene = window.__renderScene!;
    return {
      scene,
      engine: scene.getEngine(),
      canvas: scene.getEngine().getRenderingCanvas()!,
    };
  });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByRole('button', { name: 'Restart graphics session', exact: true })
    .click();
  await enterCity(page);
  const retired = await old.evaluate(({ scene, engine, canvas }) => ({
    disposed: scene.isDisposed,
    meshes: scene.meshes.length,
    textures: scene.textures.length,
    skeletons: scene.skeletons.length,
    animationGroups: scene.animationGroups.length,
    loops: engine.activeRenderLoops.length,
    cache: engine.getLoadedTexturesCache().length,
    canvasConnected: canvas.isConnected,
  }));
  console.log('restart retired session', JSON.stringify(retired));
  expect(retired).toEqual({
    disposed: true,
    meshes: 0,
    textures: 0,
    skeletons: 0,
    animationGroups: 0,
    loops: 0,
    cache: 0,
    canvasConnected: false,
  });
  await old.dispose();
  const lost = await page.evaluateHandle(() => {
    const scene = window.__renderScene!;
    return { scene, engine: scene.getEngine() };
  });
  const supported = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      const ext = canvas
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context');
      ext?.loseContext();
      return !!ext;
    });
  expect(supported).toBe(true);
  await expect(page.getByRole('alert')).toContainText('context was lost');
  await expect(page.locator('canvas')).toHaveCount(0);
  const contextRetired = await lost.evaluate(({ scene, engine }) => ({
    disposed: scene.isDisposed,
    meshes: scene.meshes.length,
    textures: scene.textures.length,
    loops: engine.activeRenderLoops.length,
    cache: engine.getLoadedTexturesCache().length,
  }));
  console.log('context-loss retired session', JSON.stringify(contextRetired));
  expect(contextRetired).toEqual({
    disposed: true,
    meshes: 0,
    textures: 0,
    loops: 0,
    cache: 0,
  });
  await lost.dispose();
  await page.getByRole('button', { name: /Retry initialization/ }).click();
  await enterCity(page);
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});
