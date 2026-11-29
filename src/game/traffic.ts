import {
  AVENUES_X,
  AVENUES_Z,
  PARKING_SPACES,
  EXTENSION_PARKING,
} from './cityLayout';
import type { CarState, DrivingInput } from './citySimulation';
import type { Position2 } from './movement';
import { VEHICLE_PROFILES, type VehicleModel } from './vehicleProfiles';
import { VEHICLE_SPECS } from './vehicleSpecs';
export type SignalColour = 'red' | 'yellow' | 'green';
export interface Junction extends Position2 {
  id: string;
  offset: number;
}
export const JUNCTIONS: Junction[] = AVENUES_X.flatMap((x, i) =>
  AVENUES_Z.map((z, j) => ({
    x,
    z,
    id: `junction-${x}-${z}`,
    offset: (i + j) * 4,
  })),
);
/** Protected all-red pedestrian phase, identical logic for the lamps and AI. */
export function signalAt(time: number, j: Junction) {
  const t = (((time + j.offset) % 58) + 58) % 58;
  return {
    ew: (t < 18 ? 'green' : t < 21 ? 'yellow' : 'red') as SignalColour,
    ns: (t >= 23 && t < 41
      ? 'green'
      : t >= 41 && t < 44
        ? 'yellow'
        : 'red') as SignalColour,
    walk: t >= 46,
  };
}
export type RoadClass = 'local' | 'collector' | 'arterial';
export function roadClass(p: Position2): RoadClass {
  return Math.abs(p.x) >= 173 || p.z === -180 || p.z === 284
    ? 'arterial'
    : Math.abs(p.x) === 101 || p.z === 28 || p.z === 140
      ? 'collector'
      : 'local';
}
export const ROAD_SPEEDS = {
  local: 30 / 3.6,
  collector: 40 / 3.6,
  arterial: 50 / 3.6,
};
export interface LanePoint extends Position2 {
  junction?: Junction;
  axis?: 'ew' | 'ns';
  turn?: boolean;
  speedLimit?: number;
  stop?: boolean;
}
/** Connected lane-centre paths with tangent quarter turns, not square waypoint cuts. */
export function laneCircuit(corners: Position2[]): LanePoint[] {
  const out: LanePoint[] = [];
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i],
      previous = corners[(i + corners.length - 1) % corners.length],
      next = corners[(i + 1) % corners.length];
    const unit = (a: Position2, b: Position2) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
    };
    const a = unit(previous, c),
      b = unit(c, next),
      r = 7;
    const entry = {
        x: c.x - a.x * r + a.z * 1.75,
        z: c.z - a.z * r - a.x * 1.75,
      },
      exit = { x: c.x + b.x * r + b.z * 1.75, z: c.z + b.z * r - b.x * 1.75 };
    const control = a.x ? { x: exit.x, z: entry.z } : { x: entry.x, z: exit.z };
    const j = JUNCTIONS.find((j) => j.x === c.x && j.z === c.z);
    // The curve starts 7m from the centre, but a vehicle's *front* must
    // stop behind the painted 8.1m line. A separate upstream stop waypoint
    // also prevents a phase change from freezing cars halfway round a turn.
    out.push({
      x: entry.x - a.x * 3.5,
      z: entry.z - a.z * 3.5,
      junction: j,
      axis: a.x ? 'ew' : 'ns',
      turn: true,
    });
    out.push({ ...entry, turn: true });
    for (let k = 1; k <= 10; k++) {
      const t = k / 10,
        u = 1 - t;
      out.push({
        x: u * u * entry.x + 2 * u * t * control.x + t * t * exit.x,
        z: u * u * entry.z + 2 * u * t * control.z + t * t * exit.z,
        turn: true,
      });
    }
    // Insert intermediate junction approaches/exits along a long avenue.
    const intermediate = JUNCTIONS.filter(
      (j) =>
        Math.abs(b.x ? j.z - c.z : j.x - c.x) < 0.01 &&
        (j.x - c.x) * b.x + (j.z - c.z) * b.z > 8 &&
        (next.x - j.x) * b.x + (next.z - j.z) * b.z > 8,
    ).sort((u, v) => (u.x - v.x) * b.x + (u.z - v.z) * b.z);
    for (const junction of intermediate) {
      out.push({
        x: junction.x - b.x * (r + 3.5) + b.z * 1.75,
        z: junction.z - b.z * (r + 3.5) - b.x * 1.75,
        junction,
        axis: b.x ? 'ew' : 'ns',
      });
      out.push({
        x: junction.x + b.x * r + b.z * 1.75,
        z: junction.z + b.z * r - b.x * 1.75,
      });
    }
  }
  return out;
}
export interface TrafficAgent {
  route: LanePoint[];
  goal: number;
  waiting: string | null;
  blockedFor: number;
  committedGoal?: number;
  recovery?: number;
  recoveries?: number;
}
export function trafficInput(
  car: CarState,
  agent: TrafficAgent,
  time: number,
  dt: number,
  obstacles: (Position2 & {
    speed?: number;
    yaw?: number;
    radius?: number;
    model?: VehicleModel;
  })[],
  weatherGrip = 1,
): DrivingInput {
  const spec = VEHICLE_SPECS[car.model ?? 'hatch'];
  let goal = agent.route[agent.goal];
  let distance = Math.hypot(goal.x - car.x, goal.z - car.z);
  const mustStop = () => {
    if (!goal.junction || agent.committedGoal === agent.goal) return false;
    const colour = signalAt(time, goal.junction)[goal.axis ?? 'ew'];
    if (
      colour === 'yellow' &&
      car.speed > 1 &&
      (car.speed * car.speed) / 6 + 0.8 > distance
    ) {
      // Dilemma-zone commitment is latched only for this stop waypoint.
      agent.committedGoal = agent.goal;
      return false;
    }
    return colour !== 'green';
  };
  let red = mustStop();
  for (
    let n = 0;
    n < agent.route.length && distance < 1.15 && !red && !goal.stop;
    n++
  ) {
    agent.goal = (agent.goal + 1) % agent.route.length;
    agent.committedGoal = undefined;
    goal = agent.route[agent.goal];
    distance = Math.hypot(goal.x - car.x, goal.z - car.z);
    red = mustStop();
  }
  const yaw = Math.atan2(goal.x - car.x, goal.z - car.z),
    error = Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw));
  let speed =
    ROAD_SPEEDS[roadClass(goal)] * spec.ai.preferredSpeed * weatherGrip;
  if (goal.speedLimit !== undefined) speed = Math.min(speed, goal.speedLimit);
  if (goal.stop)
    speed = Math.min(speed, Math.sqrt(2 * 2 * Math.max(0, distance - 0.22)));
  // Approach a turn before the high-curvature segment, not after overshooting it.
  const nextTurn =
    goal.turn || agent.route[(agent.goal + 1) % agent.route.length].turn;
  if (nextTurn)
    speed = Math.min(
      speed,
      Math.sqrt(2.2 * Math.max(0, distance - 4) + 3.2 ** 2),
    );
  if (goal.turn && distance < 10) speed = Math.min(speed, 3.2);
  if (red)
    speed = Math.min(speed, Math.sqrt(2 * 3 * Math.max(0, distance - 0.45)));
  let queue = false;
  const front = VEHICLE_PROFILES[car.model ?? 'hatch'].halfLength;
  for (const p of obstacles) {
    const dx = p.x - car.x,
      dz = p.z - car.z,
      forward = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw),
      side = Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw));
    const rear = p.model
      ? VEHICLE_PROFILES[p.model].halfLength
      : (p.radius ?? 0.3);
    const gap = front + rear + 0.75;
    const headway = gap + Math.abs(car.speed) * spec.ai.headway;
    if (forward > 0 && forward < headway && side < 1.25 + (p.radius ?? 0.3)) {
      speed = Math.min(speed, Math.max(0, (forward - gap) / spec.ai.headway));
      queue = true;
    }
  }
  agent.waiting = red && distance < 12 ? 'signal' : queue ? 'traffic' : null;
  agent.blockedFor =
    Math.abs(car.speed) < 0.15 && !agent.waiting ? agent.blockedFor + dt : 0;
  if (agent.blockedFor > 6 && !agent.recovery) {
    agent.recovery = 1.2;
    agent.recoveries = (agent.recoveries ?? 0) + 1;
    agent.blockedFor = 0;
  }
  if ((agent.recovery ?? 0) > 0) {
    agent.recovery = Math.max(0, (agent.recovery ?? 0) - dt);
    const rearClear = !obstacles.some((p) => {
      const dx = p.x - car.x,
        dz = p.z - car.z;
      const back = -(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw));
      return (
        back > 0 &&
        back < 4 + (p.radius ?? 0.3) &&
        Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)) <
          1.4 + (p.radius ?? 0.3)
      );
    });
    agent.waiting = 'recovery';
    return {
      throttle: rearClear ? -0.28 : 0,
      steer: 0,
      brake: !rearClear || car.speed > 0.1 || car.speed < -1,
    };
  }
  const steer =
    -Math.atan2(2 * spec.wheelbase * Math.sin(error), Math.max(2, distance)) /
    (spec.steeringLimit / (1 + (Math.abs(car.speed) / 10) ** 1.6));
  return {
    throttle:
      speed > car.speed + 0.25 ? Math.min(1, (speed - car.speed) * 0.5) : 0,
    steer: Math.max(-1, Math.min(1, steer)),
    brake: car.speed > speed + 0.15 || (!!red && distance < 0.7),
  };
}
export function crossingAllowed(time: number, p: Position2) {
  const j = JUNCTIONS.find((j) => Math.hypot(j.x - p.x, j.z - p.z) < 13);
  return !j || signalAt(time, j).walk;
}

export const VEHICLE_SPAWNS = [
  [18, 21.5, Math.PI / 2],
  [70, 26.25, Math.PI / 2],
  [99.25, -12, Math.PI],
  [-226, -195, 0],
  [-216, -195, 0],
  [136, -178.25, -Math.PI / 2],
  [-160, -109.75, Math.PI / 2],
  [-90, 141.75, -Math.PI / 2],
  [176, 210.25, Math.PI / 2],
  [50, 282.25, Math.PI / 2],
  [-200, 26.25, Math.PI / 2],
  [115, 66.25, Math.PI / 2],
  [-206, -195, 0],
  ...PARKING_SPACES.filter(
    (p) =>
      p.id.startsWith('north-court-') || p.id.startsWith('harbour-service-'),
  ).map((p) => [p.x, p.z, p.yaw]),
];

export const EXTENSION_TRAFFIC_START = VEHICLE_SPAWNS.length;
export const EXTENSION_TRAFFIC = [
  [-389, -173, -324, -180],
  [29, 317, -324, -180],
  [-389, -245, -180, 28],
  [-389, -245, 68, 284],
  [245, 389, -180, 28],
  [245, 389, 68, 284],
  [-245, -29, 284, 428],
  [29, 245, 284, 428],
];
for (const [left, , , bottom] of EXTENSION_TRAFFIC)
  VEHICLE_SPAWNS.push([left + 22, bottom - 1.75, Math.PI / 2]);
VEHICLE_SPAWNS.push(...EXTENSION_PARKING.map((p) => [p.x, p.z, p.yaw]));
