import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
const { PNG } = createRequire(import.meta.url)('pngjs');
const evidence = process.env.CAPTURE_M3_REFINEMENT === '1';
test('M3 refinement exact UI/actions, real orientation drive, resume/checkpoint and recovery', async ({
  page,
}) => {
  test.setTimeout(1_800_000);
  page.setDefaultTimeout(240000);
  // One fixed viewport for the entire run. No cropped or resized evidence.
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
  const freeze = () =>
    page.evaluate(() => {
      const s = window.__renderScene!,
        e = s.getEngine();
      e.stopRenderLoop();
    });
  const ticks = (count = 5) =>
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
  const capture = async (name: string) => {
    if (!evidence) return;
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
    const bytes = await page.screenshot({
      path: `artifacts/milestone3-refinement/${name}.png`,
      timeout: 180000,
    });
    const im = PNG.sync.read(bytes);
    expect(im.width).toBe(960);
    expect(im.height).toBe(640);
    let visible = 0,
      total = 0;
    for (let y = 150; y < 450; y += 8)
      for (let x = 270; x < 730; x += 8) {
        const p = (y * im.width + x) * 4;
        visible +=
          Math.max(im.data[p], im.data[p + 1], im.data[p + 2]) > 16 ? 1 : 0;
        total++;
      }
    expect(visible / total).toBeGreaterThan(0.2);
    console.log('refinement capture', name);
  };
  await freeze();
  await capture('01-main-menu');
  await page
    .getByRole('navigation', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Play', exact: true })
    .click();
  await ticks(200);
  await expect(
    page.getByRole('dialog', { name: 'Controls and accessibility' }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Open city map/ })).toHaveCount(
    1,
  );
  await expect(
    page.getByRole('button', { name: 'M Map', exact: true }),
  ).toHaveCount(0);
  await capture('02-clean-gameplay-controls-hidden');
  await page
    .getByRole('button', { name: 'Open controls', exact: true })
    .click();
  const controls = page.getByRole('dialog', {
    name: 'Controls and accessibility',
  });
  await expect(controls).toBeVisible();
  await expect(controls).toContainText('WASD');
  await expect(controls).toContainText('Q cycles');
  await capture('03-controls-open');
  await controls.getByRole('button', { name: 'Close controls' }).click();
  await ticks();
  await expect(controls).toHaveCount(0);
  const before = await page.evaluate(() => window.__CODEVERSE__!.z);
  await page.keyboard.down('w');
  await ticks(25);
  await page.keyboard.up('w');
  await ticks(10);
  expect(await page.evaluate(() => window.__CODEVERSE__!.z)).toBeLessThan(
    before - 0.5,
  );
  // Search actual live target overlaps, without registering synthetic actions
  // or relocating NPCs/cars. Only player approach is staged; no travel claim.
  const overlap = await page.evaluate(() => {
    const s = window.__renderScene!,
      e = s.getEngine(),
      old = e.getDeltaTime,
      root = s.getTransformNodeByName('player-controller')!,
      actors = window.__CODEVERSE__!.city.pedestrians.filter(
        (p) => p.visible && p.id !== 15 && p.state !== 'seated',
      );
    e.getDeltaTime = () => 0;
    try {
      for (const a of actors)
        for (let angle = 0; angle < 12; angle++) {
          const theta = (angle * Math.PI) / 6;
          root.position.set(
            a.x + Math.cos(theta) * 1.7,
            0,
            a.z + Math.sin(theta) * 1.7,
          );
          root.rotation.y = Math.atan2(
            a.x - root.position.x,
            a.z - root.position.z,
          );
          s.onBeforeAnimationsObservable.notifyObservers(s);
          // The shared LOS resolver now uses the actual camera. Let its spring
          // settle after this staged player approach; a transient two-target
          // snapshot that loses its seat behind geometry on the next update
          // is not a valid Q-cycle fixture. Actors/targets are never relocated.
          e.getDeltaTime = () => 50;
          for (let settle = 0; settle < 30; settle++)
            s.onBeforeAnimationsObservable.notifyObservers(s);
          e.getDeltaTime = () => 0;
          const d = window.__CODEVERSE__!,
            available = d.actions.filter(
              (v) =>
                !v.disabled &&
                /^(resident-|vehicle-|bench-|park-|promenade-)/.test(v.id),
            );
          if (d.actions.length > 1 && available.length)
            return {
              actions: d.actions,
              selected: d.selectedAction,
              target: available[0].id,
            };
        }
      return null;
    } finally {
      e.getDeltaTime = old;
    }
  });
  expect(overlap).not.toBeNull();
  const firstAction = overlap!.selected;
  await page.keyboard.press('q');
  await ticks(1);
  expect(
    await page.evaluate(() => window.__CODEVERSE__!.selectedAction),
  ).not.toBe(firstAction);
  for (
    let n = 0;
    n < 12 &&
    (await page.evaluate(
      (id) => window.__CODEVERSE__!.selectedAction !== id,
      overlap!.target,
    ));
    n++
  ) {
    await page.keyboard.press('q');
    await ticks(1);
  }
  expect(await page.evaluate(() => window.__CODEVERSE__!.selectedAction)).toBe(
    overlap!.target,
  );
  await capture('19-multiple-contextual-actions');
  await page.keyboard.press('e');
  await ticks(20);
  expect(
    await page.evaluate(() => {
      const d = window.__CODEVERSE__!;
      return d.interacting || d.seated || d.driving;
    }),
  ).toBe(true);
  await page.keyboard.press('e');
  await ticks(20);
  expect(
    await page.evaluate(() => {
      const d = window.__CODEVERSE__!;
      return d.interacting || d.seated || d.driving;
    }),
  ).toBe(false);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(-390, 0, -300),
  );
  await ticks(1);
  await page.evaluate(
    (id) =>
      window.dispatchEvent(new CustomEvent('codeverse:action', { detail: id })),
    overlap!.target,
  );
  await ticks(1);
  expect(
    await page.evaluate(() => {
      const d = window.__CODEVERSE__!;
      return d.interacting || d.seated || d.driving;
    }),
  ).toBe(false);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(0, 0, 18),
  );
  await ticks(5);
  await page.getByRole('button', { name: /Open city map/ }).click();
  const map = page.getByRole('dialog', { name: 'City street map' });
  await expect(map).toBeVisible();
  await map.getByRole('button', { name: 'Locate player' }).click();
  await capture('04-map-player-location');
  await map.getByRole('button', { name: 'Fit city' }).click();
  await capture('15-map-fit-scale');
  await map
    .getByRole('button', { name: 'River Gardens arrival', exact: false })
    .click();
  await capture('05-destination-waypoint');
  await map.getByRole('button', { name: 'Clear waypoint' }).click();
  await map.getByRole('button', { name: 'Start drive', exact: true }).click();
  await ticks();
  await expect(map).toContainText('Enter a parked vehicle');
  await map.getByRole('button', { name: /Resume/ }).click();
  await ticks();
  // Staging only the approach beside a real parked car isolates entry. From
  // entry to arrival the controller continuously drives with normal key handlers.
  await page.evaluate(() => {
    const p =
      window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(18, 0, 23.6);
  });
  await ticks();
  const carAction = page
    .getByTestId('interact-prompt')
    .getByRole('button', { name: 'Enter sports', exact: true });
  await expect(carAction).toBeEnabled();
  await capture('06-vehicle-context-action');
  // Move after the rendered prompt, with NO simulation tick to refresh it.
  // E must reject the departed car ID, not execute nearby plaza information.
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(0, 0, 1.8),
  );
  await page.keyboard.press('e');
  await ticks(1);
  expect(await page.evaluate(() => window.__CODEVERSE__!.interacting)).toBe(
    false,
  );
  expect(await page.evaluate(() => window.__CODEVERSE__!.driving)).toBe(false);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(18, 0, 23.6),
  );
  await ticks(2);
  await carAction.click();
  await ticks(40);
  expect(await page.evaluate(() => window.__CODEVERSE__!.driving)).toBe(true);
  await capture('07-vehicle-gameplay-objective');
  const drive = await page.evaluate(async () => {
    const s = window.__renderScene!,
      e = s.getEngine(),
      old = e.getDeltaTime;
    e.getDeltaTime = () => 50;
    const held = new Set<string>();
    let frames = 0,
      distance = 0;
    const car = () =>
      window.__CODEVERSE__!.city.vehicles.find((v) => v.occupied)!;
    const key = (k: string, on: boolean) => {
      if (held.has(k) === on) return;
      window.dispatchEvent(
        new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k }),
      );
      if (on) held.add(k);
      else held.delete(k);
    };
    const clear = () => {
      for (const k of [...held]) key(k, false);
    };
    const advance = () => {
      const p = { x: car().x, z: car().z };
      s.onBeforeAnimationsObservable.notifyObservers(s);
      frames++;
      distance += Math.hypot(car().x - p.x, car().z - p.z);
    };
    const target = async (x: number, z: number, r: number) => {
      for (let i = 0; i < 1500; i++) {
        const c = car(),
          dx = x - c.x,
          dz = z - c.z,
          d = Math.hypot(dx, dz);
        if (d < r) {
          clear();
          return;
        }
        const angle = Math.atan2(
            Math.sin(Math.atan2(dx, dz) - c.yaw),
            Math.cos(Math.atan2(dx, dz) - c.yaw),
          ),
          steer =
            -Math.atan2(2 * 2.7 * Math.sin(angle), Math.max(2, d)) /
            (0.5 / (1 + (Math.abs(c.speed) / 10) ** 1.6));
        const desired =
          Math.abs(angle) > 0.35
            ? 2.5
            : Math.min(5, Math.sqrt(2.4 * Math.max(0, d - 1) + 9));
        key('a', steer < -0.08);
        key('d', steer > 0.08);
        key('w', c.speed < desired - 0.1);
        key('s', c.speed > desired + 1);
        advance();
        if (frames % 100 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      throw Error(`Drive blocked before ${x},${z}: ${JSON.stringify(car())}`);
    };
    try {
      for (const [x, z, r] of [
        [25, 21.5, 1.1],
        [29, 24, 1.1],
        [30.75, 29, 1.1],
        [30.75, 36, 1.1],
        [30.75, 43, 2],
        [30.75, 122, 2],
        [30.75, 165, 1.8],
      ])
        await target(x, z, r);
      key(' ', true);
      for (let i = 0; i < 120; i++) advance();
      clear();
      return {
        frames,
        distance,
        objective: window.__CODEVERSE__!.objective,
        position: car(),
        health: window.__CODEVERSE__!.health,
      };
    } finally {
      clear();
      e.getDeltaTime = old;
    }
  });
  console.log('refinement continuous orientation drive', JSON.stringify(drive));
  expect(drive.distance).toBeGreaterThan(100);
  expect(drive.objective.stage).toBe('complete');
  expect(drive.health).toBeGreaterThan(0);
  await ticks();
  await capture('08-objective-arrival-complete');
  await page.keyboard.press('e');
  await ticks(20);
  expect(await page.evaluate(() => window.__CODEVERSE__!.driving)).toBe(false);
  await page.getByRole('button', { name: /Open city map/ }).click();
  await map.getByRole('button', { name: 'Locate arrival' }).click();
  await capture('09-objective-map-arrival');
  await map.getByRole('button', { name: 'Zoom in' }).click();
  await capture('16-map-close-zoom');
  await map.getByRole('button', { name: /Resume/ }).click();
  await ticks();
  // Isolate an actually eligible live resident after the camera settles from
  // the staged distant approach. Range/LOS are not bypassed by the fixture.
  const approachedResident = await page.evaluate(() => {
    const s = window.__renderScene!,
      e = s.getEngine(),
      old = e.getDeltaTime,
      root = s.getTransformNodeByName('player-controller')!;
    const ids = window
      .__CODEVERSE__!.city.pedestrians.filter(
        (p) =>
          p.visible &&
          p.id !== 15 &&
          p.state !== 'seated' &&
          p.state !== 'evading',
      )
      .map((p) => p.id);
    try {
      e.getDeltaTime = () => 50;
      for (const id of ids) {
        const a = window.__CODEVERSE__!.city.pedestrians.find(
          (p) => p.id === id,
        );
        if (!a?.visible) continue;
        root.position.set(a.x, 0, a.z + 1.6);
        root.rotation.y = Math.PI;
        for (let settle = 0; settle < 30; settle++)
          s.onBeforeAnimationsObservable.notifyObservers(s);
        const action = window.__CODEVERSE__!.actions.find(
          (a) => a.id.startsWith('resident-') && !a.disabled,
        );
        if (action) return action.id;
      }
      return null;
    } finally {
      e.getDeltaTime = old;
    }
  });
  expect(approachedResident).not.toBeNull();
  const resident = page
    .getByTestId('interact-prompt')
    .getByRole('button', { name: /^Talk to / })
    .first();
  await expect(resident).toBeEnabled();
  await resident.click();
  await ticks();
  const talk = page.getByRole('dialog', { name: 'Resident conversation' });
  await expect(talk).toBeVisible();
  await capture('10-resident-interaction');
  await page.keyboard.press('m');
  await expect(map).toHaveCount(0);
  await talk
    .getByRole('button', { name: 'Ask about this neighbourhood' })
    .click();
  await capture('17-npc-directions');
  await talk.getByRole('button', { name: 'Goodbye', exact: false }).click();
  await ticks(40);
  await expect(talk).toHaveCount(0);
  // Departing targets cannot retain a prompt; NPC session/locomotion resumes.
  expect(
    await page.evaluate(() =>
      window.__CODEVERSE__!.city.pedestrians.every(
        (p) => p.state !== 'conversing',
      ),
    ),
  ).toBe(true);
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(0, 0, 451.5),
  );
  await ticks(160);
  await page.mouse.move(80, 80);
  await page.mouse.down();
  await page.mouse.move(865, 180, { steps: 12 });
  await page.mouse.up();
  await page.mouse.wheel(0, 750);
  await ticks(180);
  await page.evaluate(async () => {
    await window.__renderScene!.metadata.inspectDistrict({ x: 0, z: 451.5 });
  });
  await capture('11-coastline-water');
  expect(
    await page.evaluate(() =>
      window.__renderScene!.getMeshByName('city distant landform')!.isEnabled(),
    ),
  ).toBe(false);
  await page.evaluate(() => {
    const p =
      window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(29, 0, 68);
  });
  await ticks(220);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('navigation', { name: 'Main menu', exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('codeverse:exploration:v1')!),
  );
  expect(saved.z).toBeCloseTo(68, 0);
  await capture('12-return-menu');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Restart graphics session' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('main')?.getAttribute('data-phase') === 'ready',
  );
  await freeze();
  await page
    .getByRole('navigation', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Continue', exact: true })
    .click();
  await ticks(180);
  expect(await page.evaluate(() => window.__CODEVERSE__!.objective.stage)).toBe(
    'complete',
  );
  expect(await page.evaluate(() => window.__CODEVERSE__!.z)).toBeCloseTo(68, 0);
  // Real context loss and new-session Retry, never a fake error overlay.
  const lost = await page.evaluate(() => {
    const s = window.__renderScene!,
      gl = (s.getEngine() as unknown as { _gl: WebGLRenderingContext })._gl,
      ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    return true;
  });
  expect(lost).toBe(true);
  await expect(
    page.getByRole('button', { name: 'Retry initialization' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Retry initialization' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('main')?.getAttribute('data-phase') === 'ready',
  );
  await freeze();
  await page
    .getByRole('navigation', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Continue', exact: true })
    .click();
  await ticks(160);
  await capture('13-recovered-city-world');
  expect(errors).toEqual([]);
  if (evidence)
    await writeFile(
      'artifacts/milestone3-refinement/verification.json',
      JSON.stringify(
        {
          viewport: { width: 960, height: 640 },
          drive,
          errors,
          notes:
            'Actual browser frames. Initial car/NPC/coast positions staged; the orientation drive uses continuous normal key handlers and bounded 50ms simulation steps, sparse rendering. Not native-time or hardware FPS acceptance.',
        },
        null,
        2,
      ),
    );
});
