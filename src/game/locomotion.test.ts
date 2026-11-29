import { canShowInteraction, INITIAL_GAME_STATE } from './state';
import { describe, it, expect } from 'vitest';
import {
  stepLocomotion,
  steeringAngle,
  cameraVehicleBlockers,
} from './locomotion';
import { chunkDistance, chunkWanted, streamingFocus } from './worldStreaming';
describe('motion and camera contracts', () => {
  it('does not show a stopped-car exit prompt while actually driving', () => {
    expect(
      canShowInteraction({
        ...INITIAL_GAME_STATE,
        driving: true,
        nearVehicle: true,
        speed: 5,
      }),
    ).toBe(false);
    expect(
      canShowInteraction({
        ...INITIAL_GAME_STATE,
        driving: true,
        nearVehicle: true,
        speed: 0,
      }),
    ).toBe(true);
    expect(
      canShowInteraction({ ...INITIAL_GAME_STATE, nearVehicle: true }),
    ).toBe(true);
  });
  it('accelerates and decelerates with a finite, small stopping distance', () => {
    const v = { vx: 0, vz: 0 };
    const start = stepLocomotion(v, 0, 1, false, Math.PI / 2, 1 / 60);
    expect(Math.hypot(start.x, start.z)).toBeLessThan(1.7 / 60);
    for (let i = 0; i < 60; i++)
      stepLocomotion(v, 0, 1, false, Math.PI / 2, 1 / 60);
    const stopping = stepLocomotion(v, 0, 0, false, Math.PI / 2, 1 / 60);
    expect(Math.abs(stopping.z)).toBeGreaterThan(0.01);
    let distance = 0;
    for (let i = 0; i < 30; i++) {
      const p = stepLocomotion(v, 0, 0, false, Math.PI / 2, 1 / 60);
      distance += Math.hypot(p.x, p.z);
    }
    expect(distance).toBeLessThan(0.15);
    expect(Math.hypot(v.vx, v.vz)).toBe(0);
  });
  it('normalizes diagonals and does not snap momentum when the orbit changes', () => {
    const a = { vx: 0, vz: 0 },
      b = { vx: 0, vz: 0 };
    for (let i = 0; i < 60; i++) {
      stepLocomotion(a, 0, 1, true, 0, 1 / 60);
      stepLocomotion(b, 1, 1, true, 0, 1 / 60);
    }
    expect(Math.hypot(a.vx, a.vz)).toBeCloseTo(Math.hypot(b.vx, b.vz), 6);
    stepLocomotion(a, 0, 1, true, Math.PI, 1 / 60);
    expect(a.vx).toBeLessThan(0);
  });
  it('keeps parking lock but reduces highway steering and excludes only the occupied camera collider', () => {
    expect(steeringAngle(1, 1)).toBeGreaterThan(steeringAngle(16, 1) * 2);
    const cars = [
      { name: 'parked', occupied: false },
      { name: 'traffic', occupied: false },
      { name: 'driver', occupied: true },
    ];
    expect(cameraVehicleBlockers(cars).map((c) => c.name)).toEqual([
      'parked',
      'traffic',
    ]);
    expect(
      cameraVehicleBlockers(cars.map((c) => ({ ...c, occupied: false }))),
    ).toHaveLength(3);
  });
  it('preserves accessor-backed vector coordinates for runtime streaming', () => {
    const vector = {
      get x() {
        return 210;
      },
      get z() {
        return -60;
      },
    };
    Object.defineProperties(vector, {
      x: { enumerable: false },
      z: { enumerable: false },
    });
    expect(streamingFocus(vector)).toEqual({ x: 210, z: -60 });
  });
  it('uses bounds not district centres, with load/unload hysteresis', () => {
    const b = { minX: 200, maxX: 250, minZ: -50, maxZ: 100 };
    expect(chunkDistance({ x: 190, z: 50 }, b)).toBe(10);
    expect(chunkWanted(150, false)).toBe(false);
    expect(chunkWanted(150, true)).toBe(true);
    expect(chunkWanted(210, true)).toBe(false);
  });
});
