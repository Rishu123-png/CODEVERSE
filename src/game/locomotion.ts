import type { Position2 } from './movement';
export interface Locomotion {
  vx: number;
  vz: number;
}
/** Planar velocity, not a scalar that vanishes when a key is released.
 * Camera changes alter intent, not existing momentum; diagonal intent is normalized.
 * Integrate at bounded substeps and return average displacement for collision sweeping.
 */
export function stepLocomotion(
  state: Locomotion,
  x: number,
  z: number,
  running: boolean,
  yaw: number,
  dt: number,
): Position2 {
  const length = Math.hypot(x, z),
    speed = running ? 4.8 : 1.7;
  const ix = length ? x / length : 0,
    iz = length ? z / length : 0;
  const goalX = (-Math.cos(yaw) * iz + Math.sin(yaw) * ix) * speed;
  const goalZ = (-Math.sin(yaw) * iz - Math.cos(yaw) * ix) * speed;
  let dx = 0,
    dz = 0;
  const count = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.008)),
    h = Math.min(dt, 0.1) / count;
  for (let n = 0; n < count; n++) {
    const a = length ? 15 : 21;
    const ex = goalX - state.vx,
      ez = goalZ - state.vz,
      d = Math.hypot(ex, ez),
      t = d ? Math.min(1, (a * h) / d) : 1;
    const oldX = state.vx,
      oldZ = state.vz;
    state.vx += ex * t;
    state.vz += ez * t;
    dx += ((oldX + state.vx) * h) / 2;
    dz += ((oldZ + state.vz) * h) / 2;
  }
  return { x: dx, z: dz };
}
/** Camera collision excludes only the occupied vehicle, never scenery or other cars. */
export function cameraVehicleBlockers<T extends { occupied: boolean }>(
  cars: T[],
): T[] {
  return cars.filter((car) => !car.occupied);
}
export function steeringAngle(speed: number, input: number): number {
  // Retain parking lock, reduce lock progressively rather than abrupt yaw at speed.
  return (
    (Math.max(-1, Math.min(1, input)) * 0.48) /
    (1 + Math.pow(Math.abs(speed) / 9, 1.6))
  );
}
