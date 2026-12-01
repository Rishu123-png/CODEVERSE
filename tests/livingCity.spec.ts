import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

// Loaded-scene integration, deliberately separate from normal-time gameplay,
// camera/visual acceptance and hardware performance. No screenshots or traces.
test('bench identity and accelerated loaded-controller ownership trip', async ({
  page,
}) => {
  test.setTimeout(900_000);
  page.setDefaultTimeout(180_000);
  await page.setViewportSize({ width: 192, height: 144 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(r.url()));
  await page.addInitScript(() =>
    localStorage.setItem('codeverse:visited', '1'),
  );
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await enterCity(page);
  await page.waitForFunction(
    () => !!window.__CODEVERSE__ && !!window.__renderScene,
  );
  await page.evaluate(() => {
    const p =
      window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(-8, 0, 10.4);
    p.rotation.y = Math.PI;
  });
  await page.waitForFunction(
    () => window.__CODEVERSE__!.interactionTarget?.id === 'bench-2',
  );
  const occupied = await page.evaluate(() => ({
    target: window.__CODEVERSE__!.interactionTarget,
    actor: window.__CODEVERSE__!.city.pedestrians.find((a) => a.id === 13)!,
  }));
  expect(occupied.target?.owner).toBe('npc-13');
  expect(occupied.actor.visible).toBe(true);
  expect(Math.hypot(occupied.actor.x + 8, occupied.actor.z - 9)).toBeLessThan(
    0.3,
  );
  await page.keyboard.press('e');
  expect(await page.evaluate(() => window.__CODEVERSE__!.seated)).toBe(false);
  await page.evaluate(() => {
    const p =
      window.__renderScene!.getTransformNodeByName('player-controller')!;
    p.position.set(-16, 0, 38.4);
    p.rotation.y = 0;
  });
  // Other valid providers (for example residents) may be in range; the
  // backwards-facing seat itself must not be offered.
  await page.waitForFunction(
    () => window.__CODEVERSE__!.interactionTarget?.id !== 'bench-11',
  );
  await page.evaluate(
    () =>
      (window.__renderScene!.getTransformNodeByName(
        'player-controller',
      )!.rotation.y = Math.PI),
  );
  await page.waitForFunction(
    () =>
      window.__CODEVERSE__!.interactionLabel === 'Sit' &&
      !window.__CODEVERSE__!.interactionDisabled,
  );
  await page.keyboard.press('e');
  await page.waitForFunction(
    () =>
      window.__CODEVERSE__!.seated &&
      !window.__CODEVERSE__!.interactionDisabled &&
      Math.abs(
        window.__renderScene!.getTransformNodeByName('Bip01')!.position.y -
          0.53,
      ) < 0.04,
  );
  await page.keyboard.press('e');
  await page.waitForFunction(
    () =>
      !window.__CODEVERSE__!.seated &&
      window.__renderScene!.getTransformNodeByName('Bip01')!.position.y > 0.8,
  );
  const result = await page.evaluate(() => {
    const scene = window.__renderScene!,
      engine = scene.getEngine();
    const player = scene.getTransformNodeByName('player-controller')!;
    engine.stopRenderLoop();
    const getDelta = engine.getDeltaTime;
    engine.getDeltaTime = () => 50;
    const phases = new Set<string>();
    let red = false,
      restart = false,
      movedOnFoot = false;
    const police = window.__CODEVERSE__!.city.vehicles.find(
      (v) => v.role === 'police',
    )!;
    const policeStart = { x: police.x, z: police.z };
    try {
      for (let n = 0; n < 11_000; n++) {
        const car = window.__CODEVERSE__!.city.vehicles[12];
        // Positioning follows the trip only to exercise nearby actor/render LOD;
        // it is not evidence of native traversal through the district.
        if (n % 10 === 0) player.position.set(car.x + 8, 0, car.z + 8);
        scene.onBeforeAnimationsObservable.notifyObservers(scene);
        const city = window.__CODEVERSE__!.city;
        phases.add(city.commuter.phase);
        const own = city.vehicles[12],
          actor = city.pedestrians.find((a) => a.id === 15)!;
        red ||= own.waiting === 'signal' && Math.abs(own.speed) < 0.4;
        restart ||= red && own.speed > 1;
        movedOnFoot ||= city.commuter.phase === 'on-foot' && actor.speed > 0.3;
        if (movedOnFoot) break;
      }
    } finally {
      engine.getDeltaTime = getDelta;
    }
    const city = window.__CODEVERSE__!.city;
    const car = city.vehicles[12];
    const patrol = city.vehicles.find((v) => v.role === 'police')!;
    return {
      phases: [...phases],
      red,
      restart,
      movedOnFoot,
      car,
      policeMoved:
        Math.hypot(patrol.x - policeStart.x, patrol.z - policeStart.z) > 15,
      owner: city.commuter.parkingOwner,
      textureSharing: (
        scene.metadata.streaming as () => {
          sharedTextures: { reusedSlots: number; uniqueAtlases: number };
        }
      )().sharedTextures,
      occupiedByInvisibleNPC: city.pedestrians.some(
        (a) => a.seat && !a.visible,
      ),
    };
  });
  expect(result.phases).toEqual([
    'approaching',
    'boarding',
    'driving',
    'parking',
    'alighting',
    'on-foot',
  ]);
  expect(
    result.red && result.restart && result.movedOnFoot && result.policeMoved,
  ).toBe(true);
  expect(Math.hypot(result.car.x + 136, result.car.z + 195)).toBeLessThan(0.8);
  expect(result.car.speed).toBe(0);
  expect(result.car.driver).toBe(false);
  expect(result.owner).toBe('resident-15');
  expect(result.textureSharing.reusedSlots).toBeGreaterThan(20);
  expect(result.textureSharing.uniqueAtlases).toBeGreaterThan(6);
  expect(result.occupiedByInvisibleNPC).toBe(false);
  expect(errors).toEqual([]);
});
