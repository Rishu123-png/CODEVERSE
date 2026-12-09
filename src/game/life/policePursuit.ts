import { cityRoute } from '../navigation';
import type { Position2 } from '../movement';

export interface PoliceRadarBlip {
  x: number;
  z: number;
  yaw: number;
  pursuing: boolean;
}

export interface PoliceNavMemory {
  route: Position2[];
  goal: number;
  refreshTimer: number;
}

export function createPoliceNavMemory(): PoliceNavMemory {
  return { route: [], goal: 0, refreshTimer: 0 };
}

/** Route pursuing police along city streets instead of straight into building walls. */
export function computePolicePursuitInput(
  car: { x: number; z: number; yaw: number; speed: number },
  target: Position2,
  dt: number,
  wantedStars: number,
  nav: PoliceNavMemory,
): { throttle: number; steer: number; brake: boolean } {
  const distToPlayer = Math.hypot(target.x - car.x, target.z - car.z);
  nav.refreshTimer = Math.max(0, nav.refreshTimer - dt);

  // Close-range line-of-sight or PIT intercept when already on same corridor
  const sameCorridor =
    Math.abs(target.x - car.x) < 10 || Math.abs(target.z - car.z) < 10;
  let aim: Position2 = target;

  if (distToPlayer > 26 && !sameCorridor) {
    if (nav.refreshTimer <= 0 || nav.route.length === 0) {
      const planned = cityRoute({ x: car.x, z: car.z }, target);
      if (planned.length > 1) {
        nav.route = planned;
        nav.goal = 1;
      }
      nav.refreshTimer = 1.15;
    }
    while (
      nav.goal < nav.route.length - 1 &&
      Math.hypot(nav.route[nav.goal].x - car.x, nav.route[nav.goal].z - car.z) <
        9
    ) {
      nav.goal++;
    }
    if (nav.route[nav.goal]) {
      aim = nav.route[nav.goal];
    }
  } else {
    nav.route.length = 0;
  }

  const targetYaw = Math.atan2(aim.x - car.x, aim.z - car.z);
  const yawErr = Math.atan2(
    Math.sin(targetYaw - car.yaw),
    Math.cos(targetYaw - car.yaw),
  );
  const closeStop = distToPlayer < (wantedStars >= 3 ? 5.2 : 7.0);
  const sharpTurn = Math.abs(yawErr) > 0.75;
  const throttle = closeStop
    ? 0
    : sharpTurn
      ? 0.58
      : wantedStars >= 3
        ? 1.0
        : 0.88;

  return {
    throttle,
    steer: Math.max(-1, Math.min(1, -yawErr * 1.45)),
    brake: closeStop && car.speed > 1.5,
  };
}
