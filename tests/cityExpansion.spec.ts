import { enterCity } from './enterCity';
import { expect, test } from '@playwright/test';

// Controller/asset/stream ownership regression only. No captures, no FPS or art rating.
test('loads the developed ring, resident rigs and returns to the retained centre', async ({
  page,
}) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 192, height: 144 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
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
  await page.goto('/?renderer=webgl2&renderAudit=1');
  await enterCity(page);
  await page.waitForFunction(
    () =>
      (!!window.__CODEVERSE__ && !!window.__renderScene) ||
      document.body.textContent?.includes('UNABLE TO ENTER THE WORLD'),
    undefined,
    { timeout: 240_000 },
  );
  expect(
    await page.locator('body').innerText(),
    errors.join('\n'),
  ).not.toContain('UNABLE TO ENTER THE WORLD');
  const result = await page.evaluate(async () => {
    const scene = window.__renderScene!,
      engine = scene.getEngine();
    engine.stopRenderLoop();
    const oldDelta = engine.getDeltaTime;
    engine.getDeltaTime = () => 50;
    const player = scene.getTransformNodeByName('player-controller')!;
    const metadata = scene.metadata as {
      inspectDistrict: (p: { x: number; z: number }) => Promise<void>;
      streaming: () => {
        resident: string[];
        failed: string[];
        distant: string[];
      };
    };
    const sites = [
      { x: -173, z: -252 },
      { x: 173, z: -324 },
      { x: -317, z: -108 },
      { x: -317, z: 140 },
      { x: 317, z: -108 },
      { x: 317, z: 212 },
      { x: -173, z: 356 },
      { x: 173, z: 428 },
      { x: 0, z: 18 },
    ];
    const districts: {
      x: number;
      z: number;
      resident: string[];
      population: number;
    }[] = [];
    const appearances = new Set<string>();
    let independentlySkinned = true,
      authoredPhone = false;
    try {
      for (const p of sites) {
        player.position.set(p.x, 0, p.z);
        await metadata.inspectDistrict(p);
        for (let i = 0; i < 100; i++)
          scene.onBeforeAnimationsObservable.notifyObservers(scene);
        const city = window.__CODEVERSE__!.city;
        city.pedestrians
          .filter((a) => a.visible)
          .forEach((a) => appearances.add(a.appearance));
        for (const a of city.pedestrians.filter((a) => a.visible)) {
          const root = scene.getTransformNodeByName(
            `pedestrian-controller-${a.id}`,
          )!;
          if (!root.getChildMeshes().some((m) => !!m.skeleton))
            independentlySkinned = false;
          if (root.getChildMeshes().some((m) => m.name === 'resident phone'))
            authoredPhone = true;
        }
        districts.push({
          ...p,
          resident: [...metadata.streaming().resident],
          population: city.pedestrians.filter((a) => a.visible).length,
        });
        if (metadata.streaming().failed.length)
          throw new Error(
            'Stream failures: ' + metadata.streaming().failed.join(','),
          );
      }
      return {
        districts,
        appearances: [...appearances],
        independentlySkinned,
        authoredPhone,
        finalStreaming: metadata.streaming(),
      };
    } finally {
      engine.getDeltaTime = oldDelta;
    }
  });
  expect(result.districts).toHaveLength(9);
  for (const visit of result.districts) {
    expect(visit.resident.length).toBeGreaterThan(0);
    expect(visit.population).toBeGreaterThan(0);
  }
  expect(result.independentlySkinned).toBe(true);
  expect(result.appearances.length).toBeGreaterThanOrEqual(6);
  expect(result.authoredPhone).toBe(true);
  expect(
    result.finalStreaming.resident.every(
      (id) => !id.startsWith('Bayfront') && !id.startsWith('Alder Heights'),
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
