import { staticVehicleContact } from './vehicleCollision';
import type { VehicleModel } from './vehicleProfiles';
import {
  integratePowertrain,
  vehicleSteering,
  VEHICLE_SPECS,
} from './vehicleSpecs';
import { isBlocked, moveWithCollision, type Position2 } from './movement';
export interface CarState extends Position2 {
  yaw: number;
  model?: VehicleModel;
  speed: number;
  steering?: number;
  pace?: number;
  dwell?: number;
}
export interface DrivingInput {
  throttle: number;
  /** Positive = driver right (D), with +Z-forward vehicle convention. */
  steer: number;
  brake: boolean;
}
export function vehicleBlocked(
  x: number,
  z: number,
  yaw: number,
  model: VehicleModel = 'concept',
): boolean {
  return staticVehicleContact({ x, z, yaw, model });
}
/** Bounded, swept bicycle model. No physics/render ownership of the same transform. */
export function stepCar(
  car: CarState,
  input: DrivingInput,
  dt: number,
  occupied: (x: number, z: number, yaw: number) => boolean = () => false,
  onImpact: (speed: number) => void = () => {},
): CarState {
  const next = { ...car };
  const steps = Math.max(
    1,
    Math.ceil(dt / Math.min(0.016, 0.16 / Math.max(1, Math.abs(car.speed)))),
  );
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    const model = car.model ?? 'concept',
      spec = VEHICLE_SPECS[model];
    next.speed = integratePowertrain(
      next.speed,
      input.throttle,
      input.brake,
      h,
      model,
    );
    const desired = vehicleSteering(model, next.speed, input.steer);
    next.steering =
      (next.steering ?? 0) +
      (desired - (next.steering ?? 0)) *
        (1 - Math.exp(-spec.steeringResponse * h));
    const requested = (Math.tan(next.steering) * next.speed) / spec.wheelbase;
    const gripRate = (spec.grip * 9.81) / Math.max(1, Math.abs(next.speed));
    const yaw =
      next.yaw - Math.max(-gripRate, Math.min(gripRate, requested)) * h;
    const x = next.x + Math.sin(yaw) * next.speed * h,
      z = next.z + Math.cos(yaw) * next.speed * h;
    if (vehicleBlocked(x, z, yaw, car.model) || occupied(x, z, yaw)) {
      onImpact(Math.abs(next.speed));
      next.speed = 0;
      break;
    }
    next.x = x;
    next.z = z;
    next.yaw = yaw;
  }
  return next;
}
export interface Walker extends Position2 {
  goal: number;
  wait: number;
  blocked: number;
  yaw: number;
  speed: number;
  pace?: number;
  dwell?: number;
}
export function stepWalker(
  w: Walker,
  route: Position2[],
  dt: number,
  avoid: (Position2 & { radius?: number })[],
): void {
  if (w.wait > 0) {
    w.wait -= dt;
    w.speed = 0;
    return;
  }
  const goal = route[w.goal],
    dx = goal.x - w.x,
    dz = goal.z - w.z,
    L = Math.hypot(dx, dz);
  if (L < 0.2) {
    w.goal = (w.goal + 1) % route.length;
    w.wait = (1.2 + (w.goal % 3) * 0.7) * (w.dwell ?? 1);
    w.speed = 0;
    return;
  }
  let vx = dx / L,
    vz = dz / L;
  for (const p of avoid) {
    const x = w.x - p.x,
      z = w.z - p.z,
      d = Math.hypot(x, z);
    const reach = (p.radius ?? 0.55) + 0.9;
    if (d < reach && d > 0.01) {
      vx += (x / d) * (reach - d) * 2;
      vz += (z / d) * (reach - d) * 2;
    }
  }
  const len = Math.hypot(vx, vz) || 1,
    step = (w.pace ?? 1.08) * dt;
  let next = moveWithCollision(w, (vx / len) * step, (vz / len) * step);
  if (
    avoid.some(
      (p) => Math.hypot(next.x - p.x, next.z - p.z) < (p.radius ?? 0.45) + 0.25,
    )
  )
    next = { x: w.x, z: w.z };
  const distance = Math.hypot(next.x - w.x, next.z - w.z);
  w.speed = distance / Math.max(0.001, dt);
  w.blocked = distance < step * 0.2 ? w.blocked + dt : 0;
  w.x = next.x;
  w.z = next.z;
  if (distance > 0.0001) w.yaw = Math.atan2(vx, vz);
  // Reverse to the previous visible sidewalk destination, never teleport out of a wall.
  if (w.blocked > 2) {
    w.goal = (w.goal + route.length - 1) % route.length;
    w.wait = 0.6;
    w.blocked = 0;
  }
}
export function safeExit(
  car: CarState,
  occupied: (x: number, z: number) => boolean = () => false,
): Position2 | undefined {
  for (const side of [-1, 1])
    for (const offset of [0, -2.8, 2.8]) {
      const x =
        car.x + Math.cos(car.yaw) * side * 1.9 + Math.sin(car.yaw) * offset;
      const z =
        car.z - Math.sin(car.yaw) * side * 1.9 + Math.cos(car.yaw) * offset;
      if (!isBlocked(x, z) && !occupied(x, z)) return { x, z };
    }
  return undefined;
}
