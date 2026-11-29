import { WORLD_BOUNDS } from './cityLayout';
import { describe, it, expect } from 'vitest';
import { DrivingCamera } from './drivingCamera';
import { VEHICLE_PROFILES, vehiclePoint } from './vehicleProfiles';
import {
  carsOverlap,
  circleHitsCar,
  staticVehicleContact,
} from './vehicleCollision';
import { WORLD_SOLIDS } from './movement';
const free = (
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
describe('vehicle camera ownership', () => {
  it('defaults to chase each entry, retains V selections and places an exact rigid cockpit eye', () => {
    const rig = new DrivingCamera(),
      car = { x: 18, z: 28, yaw: Math.PI / 2 };
    rig.enter({ x: 0, y: 2, z: 18 }, { x: 0, y: 1, z: 18 }, car.yaw);
    let chase = rig.update(car, 'suv', -0.15, 0.05, free);
    for (let i = 0; i < 100; i++)
      chase = rig.update(car, 'suv', -0.15, 0.02, free);
    expect(chase.end.x).toBeLessThan(car.x - 7);
    expect(chase.end.y).toBeGreaterThan(3);
    rig.cycle();
    let close = chase;
    for (let i = 0; i < 100; i++)
      close = rig.update(car, 'suv', -0.15, 0.02, free);
    expect(close.end.x).toBeGreaterThan(chase.end.x + 3);
    expect(close.end.y).toBeLessThan(chase.end.y - 1);
    rig.cycle();
    for (const yaw of [0, 0.5, 2, 3, -3]) {
      car.yaw = yaw;
      for (let i = 0; i < 40; i++) rig.update(car, 'suv', -0.15, 0.02, free);
      const pose = rig.update(car, 'suv', -0.15, 0.02, free),
        eye = vehiclePoint(car, VEHICLE_PROFILES.suv.eye, -0.15);
      expect(pose.end).toEqual(eye);
      expect(pose.cockpit).toBe(true);
      expect(rig.mode).toBe(2);
    }
    rig.enter(close.end, close.target, 0);
    expect(rig.mode).toBe(0);
  });
  it('retracts a rendered chase position immediately at scenery contact', () => {
    const rig = new DrivingCamera(),
      car = { x: 18, z: 28, yaw: 0 };
    rig.enter({ x: 18, y: 4, z: 20 }, { x: 18, y: 1, z: 28 }, 0);
    const pose = rig.update(car, 'hatch', 0, 0.016, () => 1);
    expect(
      Math.hypot(
        pose.end.x - car.x,
        pose.end.y - VEHICLE_PROFILES.hatch.roof * 0.75,
        pose.end.z - car.z,
      ),
    ).toBeLessThanOrEqual(1.000001);
  });
});
describe('physical vehicle hulls, not navigation bubbles', () => {
  it('permits a pedestrian a metre beside the car but retains body contact', () => {
    const car = { x: 18, z: 28, yaw: 0, model: 'suv' as const };
    expect(circleHitsCar(car, 20, 28, 0.25)).toBe(false);
    expect(circleHitsCar(car, 19, 28, 0.25)).toBe(true);
    expect(carsOverlap(car, { ...car, x: 20.1 })).toBe(false);
    expect(carsOverlap(car, { ...car, z: 31 })).toBe(true);
  });
  it('rotates complete hulls, including corner contacts', () => {
    const a = { x: 0, z: 0, yaw: Math.PI / 2, model: 'suv' as const };
    expect(circleHitsCar(a, 2, 0, 0.25)).toBe(true);
    expect(circleHitsCar(a, 0, 2, 0.25)).toBe(false);
    expect(carsOverlap(a, { ...a, x: 3.8, z: 0.4, yaw: Math.PI / 4 })).toBe(
      true,
    );
  });
  it('retains solid building/perimeter collision and an open avenue', () => {
    for (const b of WORLD_SOLIDS.slice(0, 20))
      expect(staticVehicleContact({ x: b.x, z: b.z, yaw: 0.7 })).toBe(true);
    expect(staticVehicleContact({ x: 18, z: 28, yaw: Math.PI / 2 })).toBe(
      false,
    );
    expect(staticVehicleContact({ x: WORLD_BOUNDS.maxX, z: 28, yaw: 0 })).toBe(
      true,
    );
  });
});
