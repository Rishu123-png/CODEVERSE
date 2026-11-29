import { describe, it, expect } from 'vitest';
import {
  WORLD_BOUNDS,
  WORLD_PARCELS,
  CITY_TREES,
  districtAt,
} from './cityLayout';
import { isBlocked, moveWithCollision } from './movement';
import {
  stepCar,
  vehicleBlocked,
  safeExit,
  stepWalker,
  type Walker,
} from './citySimulation';
describe('connected city foundation', () => {
  it('preserves every old central route and opens former district gates', () => {
    for (const [x, z] of [
      [57, 28],
      [0, 75],
      [-29, -60],
      [29, 74],
      [0, 140],
      [101, -108],
    ])
      expect(isBlocked(x, z)).toBe(false);
  });
  it('walks a continuous multi-district loop without teleporting or crossing a parcel', () => {
    let p = { x: 0, z: 18 };
    let length = 0;
    for (const [x, z] of [
      [0, 28],
      [101, 28],
      [101, -108],
      [-101, -108],
      [-101, 212],
      [101, 212],
      [101, 68],
      [29, 68],
      [29, 28],
      [0, 28],
      [0, 18],
    ]) {
      for (let n = 0; n < 20000; n++) {
        const dx = x - p.x,
          dz = z - p.z,
          L = Math.hypot(dx, dz);
        if (L < 0.1) break;
        const next = moveWithCollision(p, (dx / L) * 0.1, (dz / L) * 0.1);
        length += Math.hypot(next.x - p.x, next.z - p.z);
        p = next;
        expect(isBlocked(p.x, p.z)).toBe(false);
      }
      expect(Math.hypot(p.x - x, p.z - z), `route to ${x},${z}`).toBeLessThan(
        0.15,
      );
    }
    expect(length).toBeGreaterThan(1100);
  });
  it('traverses the new east/west extensions continuously on implemented roads', () => {
    let p = { x: 0, z: 28 };
    for (const [x, z] of [
      [245, 28],
      [245, -108],
      [-245, -108],
      [-245, 212],
      [245, 212],
      [245, 28],
      [0, 28],
    ]) {
      for (let i = 0; i < 12000; i++) {
        const dx = x - p.x,
          dz = z - p.z,
          L = Math.hypot(dx, dz);
        if (L < 0.15) break;
        p = moveWithCollision(p, (dx / L) * 0.2, (dz / L) * 0.2);
      }
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.2);
    }
  });
  it('blocks authored buildings, trees, reflecting pool and distant physical perimeter', () => {
    for (const b of WORLD_PARCELS)
      expect(isBlocked(b.x, b.z), b.id).toBe(b.style !== 'park');
    for (const p of CITY_TREES) expect(isBlocked(p[0], p[2])).toBe(true);
    expect(isBlocked(67, 177)).toBe(true);
    expect(isBlocked(WORLD_BOUNDS.maxX, 0)).toBe(true);
    expect(districtAt(65, -76)).toBe('Meridian Campus');
  });
});
describe('integrated vehicle mechanics', () => {
  it('accelerates, brakes, reverses and steers with partition-stable bounded motion', () => {
    let c = { x: 18, z: 28, yaw: Math.PI / 2, speed: 0 };
    expect(vehicleBlocked(c.x, c.z, c.yaw)).toBe(false);
    for (let n = 0; n < 60; n++)
      c = stepCar(c, { throttle: 1, steer: 0, brake: false }, 1 / 60);
    expect(c.x).toBeGreaterThan(20);
    expect(c.speed).toBeGreaterThan(5);
    for (let n = 0; n < 100; n++)
      c = stepCar(c, { throttle: 0, steer: 0, brake: true }, 1 / 60);
    expect(c.speed).toBeLessThan(0.001);
    for (let n = 0; n < 60; n++)
      c = stepCar(c, { throttle: -1, steer: 0.3, brake: false }, 1 / 60);
    expect(c.speed).toBeLessThan(-4);
    expect(c.yaw).not.toBe(Math.PI / 2);
  });
  it('maps positive steering (D/right) to a right turn from an eastbound heading', () => {
    const c = stepCar(
      { x: 18, z: 28, yaw: Math.PI / 2, speed: 5 },
      { throttle: 1, steer: 0.6, brake: false },
      0.5,
    );
    expect(c.z).toBeGreaterThan(28.1);
    expect(c.yaw).toBeLessThan(Math.PI / 2);
  });
  it('sweeps the whole vehicle against a building instead of tunneling at speed', () => {
    let c = { x: 65, z: 28, yaw: Math.PI, speed: 18 };
    c = stepCar(c, { throttle: 1, steer: 0, brake: false }, 2);
    expect(c.z).toBeGreaterThan(2);
    expect(vehicleBlocked(c.x, c.z, c.yaw)).toBe(false);
    expect(c.speed).toBe(0);
  });
  it('only exits onto free ground and yields to dynamic occupants', () => {
    const c = { x: 18, z: 28, yaw: Math.PI / 2, speed: 5 };
    expect(safeExit(c, () => true)).toBeUndefined();
    const p = safeExit(c)!;
    expect(isBlocked(p.x, p.z)).toBe(false);
    expect(
      stepCar(c, { throttle: 1, steer: 0, brake: false }, 0.5, () => true).x,
    ).toBe(c.x);
  });
});
describe('grounded sidewalk agents', () => {
  it('walks, waits and resumes along unobstructed destinations', () => {
    const route = [
      { x: -18, z: 23.5 },
      { x: 18, z: 23.5 },
    ];
    const w: Walker = {
      ...route[0],
      goal: 1,
      wait: 0,
      blocked: 0,
      yaw: 0,
      speed: 0,
    };
    let moved = false,
      waited = false;
    for (let n = 0; n < 4000; n++) {
      stepWalker(w, route, 1 / 60, []);
      moved ||= w.speed > 0.5;
      waited ||= w.wait > 0;
      expect(isBlocked(w.x, w.z)).toBe(false);
    }
    expect(moved).toBe(true);
    expect(waited).toBe(true);
  });
});
