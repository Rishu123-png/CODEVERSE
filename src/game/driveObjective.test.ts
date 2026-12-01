import { afterEach, expect, it, vi } from 'vitest';
import {
  CITY_ARRIVAL,
  DRIVE_OBJECTIVE_KEY,
  DriveObjective,
} from './driveObjective';
import { isBlocked } from './movement';
import { cityRoute } from './navigation';
afterEach(() => vi.unstubAllGlobals());
function storage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => values.set(k, v),
  });
  return values;
}
it('uses an actual reachable street destination', () => {
  expect(isBlocked(CITY_ARRIVAL.x, CITY_ARRIVAL.z)).toBe(false);
  expect(cityRoute({ x: 29, z: 28 }, CITY_ARRIVAL).at(-1)).toEqual({
    x: 29,
    z: 169,
  });
});
it('requires a started objective, genuine driving distance, arrival and a stop', () => {
  storage();
  const o = new DriveObjective();
  o.update(CITY_ARRIVAL, true, 0, 0.05, true);
  expect(o.progress.stage).toBe('available');
  o.start();
  o.update(CITY_ARRIVAL, false, 0, 0.05, true);
  expect(o.progress.stage).toBe('vehicle');
  o.update({ x: 29, z: 28 }, true, 4, 0.05, true);
  o.update(CITY_ARRIVAL, true, 0, 0.05, true);
  expect(o.progress.metres).toBe(0);
  expect(o.progress.stage).not.toBe('complete');
  for (let i = 0; i < 546; i++)
    o.update({ x: 31, z: 60 + i * 0.2 }, true, 4, 0.05, true);
  expect(o.progress.metres).toBeGreaterThan(65);
  expect(o.progress.stage).toBe('arriving');
  o.update(CITY_ARRIVAL, true, 0, 0.05, true);
  expect(o.progress.stage).toBe('complete');
  expect(new DriveObjective().progress.stage).toBe('complete');
});
it('does not count pause/teleport time, restores an active drive safely and tolerates bad storage', () => {
  const values = storage(),
    o = new DriveObjective();
  o.start();
  o.update({ x: 29, z: 20 }, true, 8, 0.05, true);
  o.update({ x: 29, z: 100 }, true, 8, 0.05, false);
  o.update({ x: 29, z: 101 }, true, 8, 0.05, true);
  expect(o.progress.metres).toBe(0);
  expect(new DriveObjective().progress.stage).toBe('vehicle');
  values.set(DRIVE_OBJECTIVE_KEY, '{bad');
  expect(new DriveObjective().progress.stage).toBe('available');
});

it('does not complete from a teleport even after distance was accumulated elsewhere', () => {
  storage();
  const o = new DriveObjective();
  o.start();
  for (let i = 0; i < 500; i++)
    o.update({ x: 29, z: -200 + i * 0.2 }, true, 4, 0.05, true);
  expect(o.progress.metres).toBeGreaterThan(65);
  o.update(CITY_ARRIVAL, true, 0, 0.05, true);
  o.update(CITY_ARRIVAL, true, 0, 0.05, true);
  expect(o.progress.stage).not.toBe('complete');
});

it('rejects a displaced car after pause or leaving the car', () => {
  storage();
  for (const driving of [true, false]) {
    const o = new DriveObjective();
    o.start();
    for (let i = 0; i < 500; i++)
      o.update({ x: 31, z: -200 + i * 0.2 }, true, 4, 0.05, true);
    expect(o.progress.metres).toBeGreaterThan(65);
    o.update({ x: 31, z: -100 }, driving, 0, 0.05, !driving);
    o.update(CITY_ARRIVAL, true, 0, 0.05, true);
    expect(o.progress.stage).not.toBe('complete');
  }
});

it('preserves a legitimate approach when the map pauses near arrival', () => {
  storage();
  const o = new DriveObjective();
  o.start();
  for (let i = 0; i < 541; i++)
    o.update({ x: 31, z: 60 + i * 0.2 }, true, 4, 0.05, true);
  o.update({ x: 31, z: 168 }, true, 0, 0.05, false);
  expect(o.progress.stage).not.toBe('complete');
  o.update({ x: 31, z: 168 }, true, 0, 0.05, true);
  expect(o.progress.stage).toBe('complete');
});
