import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { enterCity } from './enterCity';

test.use({ video: { mode: 'on', size: { width: 640, height: 426 } } });
// Controlled simulation/ownership inspection with real input and collision,
// sparse rendered evidence. Not native-time/FPS or owner visual acceptance.
test('vehicle mode, camera targeting/occlusion, identities and restart remain coherent', async ({
  page,
}) => {
  test.setTimeout(1_800_000);
  page.setDefaultTimeout(180_000);
  await page.setViewportSize({ width: 960, height: 640 });
  const dir = 'artifacts/interaction-refinement';
  await mkdir(dir, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('codeverse:visited', '1');
    if (!localStorage.getItem('codeverse:character:v1'))
      localStorage.setItem(
        'codeverse:character:v1',
        '{"outfit":"male-default","cap":false}',
      );
  });
  const tick = (n = 5) =>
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
    }, n);
  const capture = async (name: string) => {
    await page.evaluate(() => {
      const s = window.__renderScene!,
        e = s.getEngine(),
        old = e.getDeltaTime;
      e.getDeltaTime = () => 50;
      try {
        for (let i = 0; i < 2; i++) {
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
    await page.screenshot({ path: `${dir}/${name}.png`, timeout: 180_000 });
  };
  const current = () => page.evaluate(() => window.__CODEVERSE__!);
  const evidence: Record<string, unknown> = {};
  try {
    await page.goto('/?renderer=webgl2&renderAudit=1');
    await enterCity(page);
    await page.evaluate(() =>
      window.__renderScene!.getEngine().stopRenderLoop(),
    );
    await tick(180);
    const profile = await page.evaluateHandle(
      () => window.__CODEVERSE__!.city.pedestrians[0].identity,
    );
    await tick(2);
    expect(
      await profile.evaluate(
        (identity) =>
          identity === window.__CODEVERSE__!.city.pedestrians[0].identity,
      ),
    ).toBe(true);
    expect(
      await profile.evaluate(
        (identity) =>
          Object.isFrozen(identity) && Object.isFrozen(identity.personality),
      ),
    ).toBe(true);
    await profile.dispose();
    const originalNPCs = (await current()).city.pedestrians
      .filter((p) => p.id < 15)
      .map((p) => ({
        id: p.id,
        identity: p.identity,
        appearance: p.appearance,
      }));
    await page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .position.set(18, 0, 27.5),
    );
    await tick();
    expect((await current()).actions.some((a) => a.id === 'vehicle-0')).toBe(
      false,
    );
    await page.keyboard.down('w');
    await tick(30);
    await page.keyboard.up('w');
    await tick(5);
    expect((await current()).actions.some((a) => a.id === 'vehicle-0')).toBe(
      true,
    );
    await expect(page.getByTestId('interaction-reticle')).toHaveCount(1);
    await capture('01-valid-vehicle-target');
    evidence.approach = await current();
    expect((await current()).aimedTarget).toBe('vehicle-0');
    // An actual solid, pickable wall inserted between the actor and car must
    // block both visibility and stale-ID dispatch, not merely dim the dot.
    await page.evaluate(async () => {
      const modulePath = '/src/game/babylon.ts';
      const B = await import(/* @vite-ignore */ modulePath);
      const s = window.__renderScene!;
      const mesh = B.MeshBuilder.CreateBox(
        '__interaction-regression-wall',
        { width: 8, height: 4, depth: 0.2 },
        s,
      );
      mesh.position.set(18, 1.5, 23.7);
      mesh.computeWorldMatrix(true);
    });
    await tick();
    expect((await current()).actions.some((a) => a.id === 'vehicle-0')).toBe(
      false,
    );
    await page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent('codeverse:action', { detail: 'vehicle-0' }),
      ),
    );
    expect((await current()).driving).toBe(false);
    await capture('02-occluded-target-rejected');
    await page.evaluate(() =>
      window
        .__renderScene!.getMeshByName('__interaction-regression-wall')!
        .dispose(),
    );
    await tick();
    // Capture the synchronous event; engine is stopped, so no simulation frame
    // can accidentally hide the original stale-driving publication defect.
    await page.evaluate(() => {
      const states: unknown[] = [];
      (
        window as unknown as { __interactionStates: unknown[] }
      ).__interactionStates = states;
      window.addEventListener('codeverse:state', (e) =>
        states.push((e as CustomEvent).detail),
      );
    });
    await page.keyboard.press('e');
    const immediate = await page.evaluate(() =>
      (
        window as unknown as {
          __interactionStates: import('../src/game/state').GameState[];
        }
      ).__interactionStates.at(-1)!,
    );
    expect(immediate.driving).toBe(true);
    expect(immediate.interactionMode).toBe('vehicle');
    expect(immediate.nearVehicle).toBe(false);
    expect(immediate.availableVehicle).toBeNull();
    expect(immediate.actions.map((a) => a.id)).toEqual(['exit-vehicle']);
    expect(
      await page
        .getByTestId('interact-prompt')
        .getByText('Exit vehicle', { exact: true })
        .count(),
    ).toBe(1);
    await expect(page.getByTestId('interaction-reticle')).toHaveCount(0);
    await expect(page.getByTestId('interact-prompt')).toHaveAttribute(
      'data-mode',
      'vehicle',
    );
    expect(
      await page.getByTestId('interact-prompt').getByRole('button').count(),
    ).toBe(1);
    await tick(50);
    await page.keyboard.down('w');
    await tick(18);
    await page.keyboard.up('w');
    expect((await current()).speed).toBeGreaterThan(1);
    await capture('03-driving-controls-no-enter-prompt');
    evidence.driving = await current();
    await page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent('codeverse:action', { detail: 'vehicle-0' }),
      ),
    );
    await tick();
    expect((await current()).driving).toBe(true);
    await page.keyboard.down(' ');
    await tick(100);
    await page.keyboard.up(' ');
    await page.keyboard.press('e');
    await tick(30);
    expect((await current()).driving).toBe(false);
    await expect(page.getByTestId('interaction-reticle')).toHaveCount(1);
    const afterExit = await current();
    evidence.exit = afterExit;
    const c = afterExit.city.vehicles.find(
      (c) => c.model === 'concept' && !c.traffic,
    )!;
    const distance = Math.hypot(afterExit.x - c.x, afterExit.z - c.z);
    expect(distance).toBeLessThan(4.4);
    expect(afterExit.actions.some((a) => a.id === 'vehicle-0')).toBe(true);
    await capture('04-safe-exit-context-restored');
    await page
      .getByTestId('interact-prompt')
      .getByRole('button')
      .filter({ hasText: /^Enter / })
      .first()
      .click();
    await tick(5);
    expect((await current()).driving).toBe(true);
    expect((await current()).actions.map((a) => a.id)).toEqual([
      'exit-vehicle',
    ]);
    await page.keyboard.press('e');
    await tick(30);
    expect((await current()).driving).toBe(false);
    // Staged far position tests the range guard independently of walking speed.
    await page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .position.set(0, 0, 18),
    );
    await tick();
    expect((await current()).actions.some((a) => a.id === 'vehicle-0')).toBe(
      false,
    );
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Character / Home', exact: true })
      .click();
    const home = page.getByRole('dialog', { name: 'Character home' });
    await expect(
      home.getByRole('button', { name: 'Female', exact: false }),
    ).toBeEnabled();
    await home.getByRole('button', { name: 'Female', exact: false }).click();
    await expect(
      home.getByRole('button', { name: 'Save outfit', exact: true }),
    ).toBeEnabled();
    await home
      .getByLabel('Player name', { exact: true })
      .fill('Harbour Explorer');
    await capture('05-private-player-profile');
    await home
      .getByRole('button', { name: 'Save & return', exact: true })
      .click();
    await expect(home).toHaveCount(0);
    await enterCity(page);
    await tick(5);
    expect((await current()).playerIdentity).toEqual({
      version: 1,
      entityId: 'player:local',
      name: 'Harbour Explorer',
    });
    const appearance = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('codeverse:character:v1')!),
    );
    expect(appearance.outfit).toBe('female-default');
    const fingerprint = () =>
      page.evaluate(() =>
        window
          .__renderScene!.getTransformNodeByName('player-controller')!
          .getChildMeshes()
          .map((m) => m.getTotalVertices())
          .sort((a, b) => a - b),
      );
    const before = await fingerprint();
    await page.reload();
    await enterCity(page);
    await page.evaluate(() =>
      window.__renderScene!.getEngine().stopRenderLoop(),
    );
    await tick(180);
    expect((await current()).playerIdentity.name).toBe('Harbour Explorer');
    expect(await fingerprint()).toEqual(before);
    const reloaded = (await current()).city.pedestrians
      .filter((p) => p.id < 15)
      .map((p) => ({
        id: p.id,
        identity: p.identity,
        appearance: p.appearance,
      }));
    expect(reloaded).toEqual(originalNPCs);
    expect(
      new Set((await current()).city.pedestrians.map((p) => p.identity.name))
        .size,
    ).toBe((await current()).city.pedestrians.length);
    await capture('06-reloaded-female-character');
    evidence.reloaded = await current();
    const leased = await page.evaluate(() =>
      window
        .__CODEVERSE__!.city.pedestrians.filter(
          (p) => p.id >= 16 && p.id < 1000,
        )
        .map((p) => ({
          id: p.id,
          identity: p.identity,
          appearance: p.appearance,
          root: window.__renderScene!.getTransformNodeByName(
            `pedestrian-controller-${p.id}`,
          )!.uniqueId,
        })),
    );
    expect(leased.length).toBeGreaterThan(0);
    await page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .position.set(315, 0, 340),
    );
    await tick(40);
    const retired = await page.evaluate(
      (ids) =>
        ids.every(
          (id) =>
            !window.__renderScene!.getTransformNodeByName(
              `pedestrian-controller-${id}`,
            ),
        ),
      leased.map((p) => p.id),
    );
    expect(retired).toBe(true);
    await page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .position.set(0, 0, 18),
    );
    await tick(80);
    const recreated = await page.evaluate(() =>
      window
        .__CODEVERSE__!.city.pedestrians.filter(
          (p) => p.id >= 16 && p.id < 1000,
        )
        .map((p) => ({
          id: p.id,
          identity: p.identity,
          appearance: p.appearance,
          root: window.__renderScene!.getTransformNodeByName(
            `pedestrian-controller-${p.id}`,
          )!.uniqueId,
        })),
    );
    const reused = recreated.filter((p) =>
      leased.some((old) => old.id === p.id),
    );
    expect(reused.length).toBeGreaterThan(0);
    for (const next of reused) {
      const old = leased.find((p) => p.id === next.id)!;
      expect(next.identity).toEqual(old.identity);
      expect(next.appearance).toBe(old.appearance);
      expect(next.root).not.toBe(old.root);
    }
    evidence.npcRetirement = { leased, recreated, reused };
    await page.evaluate(() =>
      window
        .__renderScene!.getTransformNodeByName('player-controller')!
        .position.set(18, 0, 23.6),
    );
    await tick(80);
    expect((await current()).aimedTarget).toBe('vehicle-0');
    await page.mouse.click(480, 320);
    await tick();
    expect((await current()).driving).toBe(true);
    expect((await current()).actions.map((a) => a.id)).toEqual([
      'exit-vehicle',
    ]);
    evidence.canvasMouseEntry = await current();

    evidence.errors = errors;
    expect(errors).toEqual([]);
  } finally {
    await writeFile(
      `${dir}/interaction-evidence.json`,
      JSON.stringify(evidence, null, 2),
    );
    const video = page.video();
    await page.close();
    await video?.saveAs(`${dir}/interaction-review.webm`);
  }
});
