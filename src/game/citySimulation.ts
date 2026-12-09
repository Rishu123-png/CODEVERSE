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
  nitro?: number;
  boosting?: boolean;
  drifting?: boolean;
  airY?: number;
  airVelY?: number;
  wrecked?: boolean;
  pace?: number;
  dwell?: number;
}
export interface DrivingInput {
  throttle: number;
  /** Positive = driver right (D), with +Z-forward vehicle convention. */
  steer: number;
  brake: boolean;
  boost?: boolean;
}
export function vehicleBlocked(
  x: number,
  z: number,
  yaw: number,
  model: VehicleModel = 'concept',
): boolean {
  return staticVehicleContact({ x, z, yaw, model });
}
/** Bounded, swept bicycle model with optional Nitro Boost, Handbrake Drift & Wet Grip. */
export function stepCar(
  car: CarState,
  input: DrivingInput,
  dt: number,
  occupied: (x: number, z: number, yaw: number) => boolean = () => false,
  onImpact: (speed: number) => void = () => {},
  roadGrip = 1,
  slideOnHit = false,
): CarState {
  const next = { ...car };
  if (next.wrecked) {
    next.speed = 0;
    next.boosting = false;
    next.drifting = false;
    return next;
  }

  let nitro = car.nitro ?? 100;
  const canBoost =
    !!input.boost && input.throttle > 0 && !input.brake && nitro > 2;
  if (canBoost) nitro = Math.max(0, nitro - dt * 26);
  else nitro = Math.min(100, nitro + dt * 9);
  next.nitro = nitro;
  next.boosting = canBoost;

  const airborne = (next.airY ?? 0) > 0.08;
  const drifting =
    !airborne &&
    input.brake &&
    Math.abs(input.steer) > 0.25 &&
    Math.abs(car.speed) > 6;
  next.drifting = drifting;

  // Step vertical jump arc when launched off a ramp
  let airY = next.airY ?? 0;
  let airVelY = next.airVelY ?? 0;
  if (airY > 0 || airVelY > 0) {
    airY += airVelY * dt;
    airVelY -= 18.5 * dt;
    if (airY <= 0) {
      if (airVelY < -4.5) onImpact(Math.abs(airVelY) * 0.7);
      airY = 0;
      airVelY = 0;
    }
  }
  next.airY = airY;
  next.airVelY = airVelY;

  const steps = Math.max(
    1,
    Math.ceil(dt / Math.min(0.016, 0.16 / Math.max(1, Math.abs(car.speed)))),
  );
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    const model = car.model ?? 'concept',
      spec = VEHICLE_SPECS[model];
    next.speed = airborne
      ? next.speed * Math.exp(-0.18 * h)
      : integratePowertrain(
          next.speed,
          input.throttle,
          drifting ? false : input.brake,
          h,
          model,
          canBoost,
        );
    if (drifting) {
      next.speed *= Math.exp(-0.9 * h);
    }
    const desired = vehicleSteering(model, next.speed, input.steer);
    next.steering =
      (next.steering ?? 0) +
      (desired - (next.steering ?? 0)) *
        (1 - Math.exp(-spec.steeringResponse * h));
    const driftFactor = drifting ? 1.38 : 1;
    const requested =
      ((Math.tan(next.steering) * next.speed) / spec.wheelbase) * driftFactor;
    const gripRate =
      (spec.grip * roadGrip * 9.81 * (drifting ? 1.15 : 1)) /
      Math.max(1, Math.abs(next.speed));
    const yaw =
      next.yaw -
      (airborne
        ? input.steer * 0.65
        : Math.max(-gripRate, Math.min(gripRate, requested))) *
        h;
    const x = next.x + Math.sin(yaw) * next.speed * h,
      z = next.z + Math.cos(yaw) * next.speed * h;
    if (vehicleBlocked(x, z, yaw, car.model) || occupied(x, z, yaw)) {
      if (slideOnHit) {
        const canSlideX =
          !vehicleBlocked(x, next.z, yaw, car.model) &&
          !occupied(x, next.z, yaw);
        const canSlideZ =
          !vehicleBlocked(next.x, z, yaw, car.model) &&
          !occupied(next.x, z, yaw);
        const glanceRatio = Math.max(
          canSlideX ? Math.abs(Math.sin(yaw)) : 0,
          canSlideZ ? Math.abs(Math.cos(yaw)) : 0,
        );
        if ((canSlideX || canSlideZ) && glanceRatio > 0.35) {
          onImpact(Math.abs(next.speed) * (1 - glanceRatio) * 0.75);
          if (canSlideX) next.x = x;
          else next.z = z;
          next.yaw = yaw;
          next.speed *= 0.84;
          continue;
        }
      }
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
  if (!route.length || !Number.isFinite(dt) || dt <= 0) {
    w.speed = 0;
    return;
  }
  w.goal = ((w.goal % route.length) + route.length) % route.length;
  dt = Math.min(dt, 0.25);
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
  // A small deterministic steering fan can pass a temporarily blocked walker
  // without a navmesh rebuild. Every candidate uses real swept collision and
  // hard occupancy, never teleportation or disabling a collider.
  let next: Position2 = { x: w.x, z: w.z },
    best = -Infinity;
  const heading = Math.atan2(vx / len, vz / len);
  for (const offset of [0, 0.55, -0.55, 1.1, -1.1]) {
    const angle = heading + offset;
    const candidate = moveWithCollision(
      w,
      Math.sin(angle) * step,
      Math.cos(angle) * step,
    );
    if (
      avoid.some(
        (p) =>
          Math.hypot(candidate.x - p.x, candidate.z - p.z) <
          (p.radius ?? 0.45) + 0.25,
      )
    )
      continue;
    const moved = Math.hypot(candidate.x - w.x, candidate.z - w.z);
    const score =
      L -
      Math.hypot(goal.x - candidate.x, goal.z - candidate.z) +
      moved * 0.3 -
      Math.abs(offset) * step * 0.05;
    if (score > best) {
      next = candidate;
      best = score;
    }
  }
  const distance = Math.hypot(next.x - w.x, next.z - w.z);
  w.speed = distance / Math.max(0.001, dt);
  w.blocked = distance < step * 0.2 ? w.blocked + dt : 0;
  if (distance > 0.0001) w.yaw = Math.atan2(next.x - w.x, next.z - w.z);
  w.x = next.x;
  w.z = next.z;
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
