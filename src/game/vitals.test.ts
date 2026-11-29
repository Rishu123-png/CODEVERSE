import { expect, it } from 'vitest';
import { PlayerVitals } from './vitals';
import { stepCar } from './citySimulation';
it('only damages on real impacts, rate limits injury, recovers safely and resets', () => {
  const v = new PlayerVitals();
  v.step(0.05, 2);
  expect(v.health).toBe(100);
  v.step(0.05, 10);
  expect(v.health).toBe(72);
  v.step(0.05, 10);
  expect(v.health).toBe(72);
  for (let i = 0; i < 300; i++) v.step(0.05, 0);
  expect(v.health).toBeGreaterThan(72);
  for (let i = 0; i < 4; i++) {
    for (let t = 0; t < 31; t++) v.step(0.05, 0);
    v.step(0.05, 22);
  }
  expect(v.health).toBe(0);
  v.step(0.05, 0);
  expect(v.health).toBe(0);
  v.reset();
  expect(v.health).toBe(100);
});
it('reports blocked vehicle impact speed, not normal braking as injury', () => {
  const car = { x: 0, z: 28, yaw: Math.PI / 2, speed: 12 },
    hits: number[] = [];
  stepCar(
    car,
    { throttle: 0, steer: 0, brake: true },
    0.05,
    () => false,
    (s) => hits.push(s),
  );
  expect(hits).toEqual([]);
  stepCar(
    car,
    { throttle: 1, steer: 0, brake: false },
    0.05,
    () => true,
    (s) => hits.push(s),
  );
  expect(hits[0]).toBeGreaterThan(10);
});
