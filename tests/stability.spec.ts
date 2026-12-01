import { mkdir, appendFile } from 'node:fs/promises';
import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

// Accelerated loaded-controller soak, not an FPS benchmark or native-time
// animation acceptance. Driving uses ordinary key handlers and real collisions;
// only the initial position beside the parked car is isolated. No car teleports,
// AI/physics overrides or collision bypasses. Run playable.spec.ts alongside it.
test('continuous city return trips, resource retirement and collision recovery', async ({
  page,
}) => {
  // Allocation stacks and JSON transfer are diagnostic overhead, not a new
  // gameplay/performance result. Normal run and resource allowance unchanged.
  test.setTimeout(process.env.TRACE_RESOURCES === '1' ? 2_700_000 : 1_200_000);
  await page.setViewportSize({ width: 192, height: 240 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    if (m.text().startsWith('soak return')) console.log(m.text());
  });
  page.on('requestfailed', (r) =>
    errors.push(r.url() + ': ' + r.failure()?.errorText),
  );
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('/assets/'))
      errors.push(`${r.status()} ${r.url()}`);
  });
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  const tracing = process.env.TRACE_RESOURCES === '1';
  if (tracing) {
    await mkdir('artifacts/resource-retirement', { recursive: true });
    await page.exposeBinding('__resourceTraceFlush', async (_source, entry) => {
      await appendFile(
        'artifacts/resource-retirement/' +
          (process.env.TRACE_RUN ?? 'baseline') +
          '.jsonl',
        JSON.stringify(entry) + '\n',
      );
    });
  }
  await page.goto(
    '/?renderer=webgl2&renderAudit=1' + (tracing ? '&resourceTrace=1' : ''),
  );
  await enterCity(page);
  await page.waitForFunction(
    () => !!window.__CODEVERSE__ && !!window.__renderScene,
    undefined,
    { timeout: 240_000 },
  );
  await page.evaluate(() =>
    window
      .__renderScene!.getTransformNodeByName('player-controller')!
      .position.set(18, 0, 23.6),
  );
  await page.waitForFunction(() => window.__CODEVERSE__!.nearVehicle);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__CODEVERSE__!.driving);
  const result = await page.evaluate(async () => {
    const trace = window.__RESOURCE_TRACE__;
    const flush = async (label?: string) => {
      if (!trace) return;
      const snapshot = label ? trace.snapshot(label) : undefined;
      const events = trace.drain();
      // Bounded IPC batches keep diagnostics from exhausting the Playwright
      // worker while serializing the initial full-city inventory.
      for (let i = 0; i < events.length; i += 500)
        await window.__resourceTraceFlush!({
          events: events.slice(i, i + 500),
        });
      if (snapshot) {
        const { resources, ...snapshotMeta } = snapshot;
        await window.__resourceTraceFlush!({ snapshotMeta });
        for (const [kind, rows] of Object.entries(resources))
          for (let i = 0; i < rows.length; i += 300)
            await window.__resourceTraceFlush!({
              snapshotPart: { label, kind, rows: rows.slice(i, i + 300) },
            });
        await window.__resourceTraceFlush!({ snapshotEnd: label });
      }
    };
    trace?.stage('driving-start');
    await flush('driving-start');
    const scene = window.__renderScene!,
      engine = scene.getEngine();
    const loops = [...engine.activeRenderLoops],
      getDelta = engine.getDeltaTime;
    engine.stopRenderLoop();
    engine.getDeltaTime = () => 50;
    const held = new Set<string>();
    const key = (name: string, on: boolean) => {
      if (held.has(name) === on) return;
      window.dispatchEvent(
        new KeyboardEvent(on ? 'keydown' : 'keyup', { key: name }),
      );
      if (on) held.add(name);
      else held.delete(name);
    };
    const clear = () => {
      for (const name of [...held]) key(name, false);
    };
    const car = () =>
      window.__CODEVERSE__!.city.vehicles.find((c) => c.occupied)!;
    const stream = scene.metadata as {
      inspectDistrict: (p: { x: number; z: number }) => Promise<void>;
      streaming: () => {
        resident: string[];
        distant: string[];
        failed: string[];
      };
    };
    const sample = () => {
      // Legitimately different admitted NPCs have different primitive/clip
      // counts. Separate their resources from static district ownership rather
      // than labeling one extra phone/rig a streaming memory leak.
      const roots = scene.transformNodes.filter((n) =>
        /^pedestrian-controller-\d+$/.test(n.name),
      );
      const meshes = roots.flatMap((r) => r.getChildMeshes());
      const nodes = new Set(roots.flatMap((r) => [r, ...r.getDescendants()]));
      const rigs = new Set(meshes.map((m) => m.skeleton).filter(Boolean));
      const clips = scene.animationGroups.filter((g) =>
        g.targetedAnimations.some((a) => nodes.has(a.target)),
      ).length;
      const phones = meshes.filter((m) => m.name === 'resident phone').length;
      return {
        meshes: scene.meshes.length - meshes.length,
        materials: scene.materials.length - phones,
        textures: scene.textures.length,
        geometries: scene.geometries.length - phones,
        skeletons: scene.skeletons.length - rigs.size,
        animations: scene.animationGroups.length - clips,
        admitted: roots.length,
      };
    };
    let distance = 0,
      frames = 0,
      peakSpeed = 0;
    const visited = new Set<string>(),
      chunks = new Set<string>(),
      samples: ReturnType<typeof sample>[] = [];
    const render = () => {
      engine.beginFrame();
      try {
        scene.render();
      } finally {
        engine.endFrame();
      }
    };
    const advance = async () => {
      const old = { x: car().x, z: car().z };
      scene.onBeforeAnimationsObservable.notifyObservers(scene);
      frames++;
      const c = car();
      distance += Math.hypot(c.x - old.x, c.z - old.z);
      peakSpeed = Math.max(peakSpeed, Math.abs(c.speed));
      visited.add(window.__CODEVERSE__!.district);
      if (
        ![c.x, c.z, c.speed, c.yaw, window.__CODEVERSE__!.health].every(
          Number.isFinite,
        )
      )
        throw Error('Nonfinite controller state');
      if (frames % 120 === 0) {
        await stream.inspectDistrict(c);
        for (const id of stream.streaming().resident) chunks.add(id);
        if (frames % 600 === 0) render();
        await flush();
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    const target = async (x: number, z: number, radius = 1.1) => {
      for (let n = 0; n < 1200; n++) {
        const c = car(),
          dx = x - c.x,
          dz = z - c.z,
          d = Math.hypot(dx, dz);
        if (d < radius) {
          clear();
          return;
        }
        const error = Math.atan2(
          Math.sin(Math.atan2(dx, dz) - c.yaw),
          Math.cos(Math.atan2(dx, dz) - c.yaw),
        );
        const steer =
          -Math.atan2(2 * 2.7 * Math.sin(error), Math.max(2, d)) /
          (0.5 / (1 + (Math.abs(c.speed) / 10) ** 1.6));
        const desired =
          Math.abs(error) > 0.35
            ? 2.6
            : Math.min(8, Math.sqrt(2.4 * Math.max(0, d - 1) + 3 ** 2));
        key('a', steer < -0.08);
        key('d', steer > 0.08);
        key('w', c.speed < desired - 0.1);
        key(' ', c.speed > desired + 0.15);
        await advance();
        if (window.__CODEVERSE__!.health <= 0)
          throw Error('Player incapacitated on route');
      }
      throw Error(
        `Route stalled: ${JSON.stringify({ car: car(), target: { x, z }, nearCars: window.__CODEVERSE__!.city.vehicles.filter((c) => !c.occupied && Math.hypot(c.x - car().x, c.z - car().z) < 12), nearPeople: window.__CODEVERSE__!.city.pedestrians.filter((p) => Math.hypot(p.x - car().x, p.z - car().z) < 8) })}`,
      );
    };
    const driveTo = async (x: number, z: number, r = 1.1) => {
      const start = { x: car().x, z: car().z },
        count = Math.ceil(Math.hypot(x - start.x, z - start.z) / 8);
      for (let i = 1; i <= count; i++)
        await target(
          start.x + ((x - start.x) * i) / count,
          start.z + ((z - start.z) * i) / count,
          i === count ? r : 1.4,
        );
    };
    try {
      // Leave the actual parked spawn without clipping the plaza bollards.
      for (const [x, z, r] of [
        [25, 21.5, 1.1],
        [29, 24, 1.1],
        [30.75, 29, 1.1],
        [30.75, 36, 1.1],
        [30.75, 43, 2],
      ])
        await driveTo(x, z, r);
      for (let lap = 0; lap < 3; lap++) {
        trace?.stage(`lap-${lap + 1}`);
        for (const [x, z, r] of [
          [30.75, 342, 2],
          [31, 350, 1.1],
          [34, 354, 1.1],
          [39, 354.25, 1.1],
          [303, 354.25, 2],
          [311, 353.5, 1.1],
          [315, 350, 1.1],
          [315.25, 344, 1.1],
          [315.25, 42, 2],
          [314.5, 34, 1.1],
          [311, 30, 1.1],
          [305, 29.75, 1.1],
          [43, 29.75, 2],
          [35, 30.5, 1.1],
          [31, 34, 1.1],
          [30.75, 43, 2],
        ])
          await driveTo(x, z, r);
        clear();
        await stream.inspectDistrict(car());
        render();
        samples.push(sample());
        await flush(`return-${lap + 1}`);
        console.log(
          'soak return',
          JSON.stringify({
            lap: lap + 1,
            distance,
            frames,
            resources: sample(),
          }),
        );
      }
      trace?.stage('collision-recovery');
      // Continuous drive to a real boundary contact; no injected health/contact.
      await driveTo(30.75, 440, 2);
      clear();
      const healthBefore = window.__CODEVERSE__!.health;
      key('w', true);
      for (let i = 0; i < 120; i++) await advance();
      clear();
      const collision = {
        healthBefore,
        healthAfter: window.__CODEVERSE__!.health,
        z: car().z,
        speed: car().speed,
      };
      key('s', true);
      for (let i = 0; i < 50; i++) await advance();
      clear();
      key(' ', true);
      for (let i = 0; i < 60; i++) await advance();
      clear();
      key('e', true);
      key('e', false);
      for (let i = 0; i < 30; i++)
        scene.onBeforeAnimationsObservable.notifyObservers(scene);
      const exited = !window.__CODEVERSE__!.driving;
      const player = scene.getTransformNodeByName('player-controller')!,
        start = player.position.clone();
      key('w', true);
      for (let i = 0; i < 30; i++)
        scene.onBeforeAnimationsObservable.notifyObservers(scene);
      clear();
      await flush('finished');
      return {
        distance,
        frames,
        peakSpeed,
        collision,
        visited: [...visited],
        chunks: chunks.size,
        samples,
        exited,
        walked: Math.hypot(
          player.position.x - start.x,
          player.position.z - start.z,
        ),
        stream: stream.streaming(),
      };
    } finally {
      await flush('finally');
      clear();
      engine.getDeltaTime = getDelta;
      for (const loop of loops) engine.runRenderLoop(loop);
    }
  });
  console.log('continuous drive soak', JSON.stringify(result));
  expect(result.distance).toBeGreaterThan(3000);
  expect(result.peakSpeed).toBeGreaterThan(5);
  expect(result.chunks).toBeGreaterThan(15);
  expect(result.visited.length).toBeGreaterThan(4);
  expect(result.collision.healthAfter).toBeLessThan(
    result.collision.healthBefore,
  );
  expect(result.collision.healthAfter).toBeGreaterThan(0);
  expect(result.collision.z).toBeLessThan(452);
  expect(Math.abs(result.collision.speed)).toBeLessThan(0.5);
  expect(result.stream.failed).toEqual([]);
  expect(result.exited).toBe(true);
  expect(result.walked).toBeGreaterThan(0.2);
  const warm = result.samples[1],
    final = result.samples[2];
  for (const k of [
    'meshes',
    'materials',
    'textures',
    'geometries',
    'skeletons',
    'animations',
  ] as const)
    expect(final[k], k).toBeLessThanOrEqual(warm[k] + 4);
  expect(errors).toEqual([]);
});
