import { describe, it, expect } from 'vitest';
import {
  CITY_SEATS,
  SeatReservations,
  PlayerSeating,
  InteractionRegistry,
} from './interactions';
import { integratePowertrain, VEHICLE_SPECS } from './vehicleSpecs';
import { stepCar, vehicleBlocked, type CarState } from './citySimulation';
import {
  JUNCTIONS,
  VEHICLE_SPAWNS,
  laneCircuit,
  signalAt,
  trafficInput,
  type TrafficAgent,
} from './traffic';
import { isBlocked, moveWithCollision } from './movement';
import {
  populationPlans,
  populationBudget,
  simulationTier,
  vehicleRenderWanted,
} from './population';
import { WORLD_PARCELS } from './cityLayout';
describe('reusable environmental interactions', () => {
  it('reserves every seat exclusively and supports sit / smooth stand / release', () => {
    const claims = new SeatReservations(),
      controller = new PlayerSeating(claims),
      seat = CITY_SEATS.find((s) => s.x === -16 && s.z === 37)!;
    expect(claims.claim(seat.id, 'npc')).toBe(true);
    expect(
      controller.enter(seat, { x: seat.x, y: 0, z: seat.z + 1.5 }, 0),
    ).toBe(false);
    claims.release(seat.id, 'npc');
    expect(
      controller.enter(seat, { x: seat.x, y: 0, z: seat.z + 1.5 }, 0),
    ).toBe(true);
    let pose = controller.update(0.35)!;
    expect(pose.z).toBeGreaterThan(seat.z);
    controller.update(0.35);
    expect(controller.phase).toBe('seated');
    expect(controller.pose).toBe('SitBench');
    expect(controller.stand(() => true)).toBe(false);
    expect(controller.stand()).toBe(true);
    pose = controller.update(0.7)!;
    expect(isBlocked(pose.x, pose.z)).toBe(false);
    expect(controller.active).toBe(false);
    expect(claims.owner(seat.id)).toBeUndefined();
  });
  it('resolves context by range and priority and cleans up providers', () => {
    const registry = new InteractionRegistry();
    let used = false;
    const off = registry.register(() => [
      {
        id: 'door',
        position: { x: 0, z: 0 },
        radius: 2,
        priority: 1,
        label: 'Open',
        perform: () => {
          used = true;
        },
      },
    ]);
    expect(registry.nearest({ x: 3, z: 0 })).toBeUndefined();
    registry.nearest({ x: 1, z: 0 })!.perform();
    expect(used).toBe(true);
    off();
    expect(registry.nearest({ x: 0, z: 0 })).toBeUndefined();
  });
});
describe('seat prompt intent', () => {
  it('does not offer the occupied bench behind or beside the player', () => {
    const registry = new InteractionRegistry();
    registry.register(() => [
      {
        id: 'behind',
        position: { x: 0, z: -1 },
        radius: 2.1,
        priority: 2,
        label: 'Sit',
        disabled: 'Seat occupied',
        directional: true,
        perform() {},
      },
      {
        id: 'side',
        position: { x: 1, z: 0 },
        radius: 2.1,
        priority: 2,
        label: 'Sit',
        disabled: 'Seat occupied',
        directional: true,
        perform() {},
      },
      {
        id: 'front',
        position: { x: 0, z: 1.5 },
        radius: 2.1,
        priority: 2,
        label: 'Sit',
        directional: true,
        perform() {},
      },
    ]);
    expect(registry.nearest({ x: 0, z: 0 }, { x: 0, z: 1 })?.id).toBe('front');
    expect(registry.nearest({ x: 0, z: 0 }, { x: 0, z: -1 })?.id).toBe(
      'behind',
    );
    expect(registry.nearest({ x: 0, z: 0 }, { x: -1, z: 0 })).toBeUndefined();
  });
});
describe('individual vehicle powertrains', () => {
  it('has distinct launch, braking, wheelbase, grip and attainable configured speed caps', () => {
    const speeds = [];
    for (const model of ['hatch', 'suv', 'concept'] as const) {
      let speed = 0;
      for (let n = 0; n < 300; n++)
        speed = integratePowertrain(speed, 1, false, 1 / 60, model);
      speeds.push(speed);
      for (let n = 0; n < 24000; n++)
        speed = integratePowertrain(speed, 1, false, 1 / 60, model);
      expect(speed).toBeCloseTo(VEHICLE_SPECS[model].maxSpeed, 2);
      const before = speed;
      for (let n = 0; n < 60; n++)
        speed = integratePowertrain(speed, 0, true, 1 / 60, model);
      expect(speed).toBeLessThan(before - 7);
    }
    expect(speeds[2]).toBeGreaterThan(speeds[0] + 5);
    expect(speeds[0]).toBeGreaterThan(speeds[1] + 2);
  });
});
describe('shared road signals and physical lane following', () => {
  it('spawns the actual configured vehicles on free physical ground without overlap', () => {
    for (let i = 0; i < VEHICLE_SPAWNS.length; i++) {
      const [x, z, yaw] = VEHICLE_SPAWNS[i];
      expect(
        vehicleBlocked(
          x,
          z,
          yaw,
          i === 0 ? 'concept' : i % 2 ? 'suv' : 'hatch',
        ),
        `spawn ${i}`,
      ).toBe(false);
      for (let j = 0; j < i; j++)
        expect(
          Math.hypot(x - VEHICLE_SPAWNS[j][0], z - VEHICLE_SPAWNS[j][1]),
        ).toBeGreaterThan(4.5);
    }
  });

  it('never gives conflicting greens; pedestrian walk is protected all-red', () => {
    for (let t = 0; t < 180; t += 0.2) {
      const s = signalAt(t, JUNCTIONS[0]);
      expect(s.ew === 'green' && s.ns === 'green').toBe(false);
      if (s.walk) {
        expect(s.ew).toBe('red');
        expect(s.ns).toBe('red');
      }
    }
  });
  it('stops a real simulated car at red then accelerates on green', () => {
    const route = laneCircuit([
      { x: 29, z: 28 },
      { x: 101, z: 28 },
      { x: 101, z: -36 },
      { x: 29, z: -36 },
    ]);
    const k = route.findIndex(
        (p) => p.junction?.x === 101 && p.junction.z === 28,
      ),
      goal = route[k];
    let time = 0;
    while (signalAt(time, goal.junction!).ew !== 'red') time += 0.1;
    let car: CarState = {
      x: goal.x - 12,
      z: goal.z,
      yaw: Math.PI / 2,
      speed: 5,
      model: 'hatch' as const,
    };
    const agent: TrafficAgent = {
      route,
      goal: k,
      waiting: null,
      blockedFor: 0,
    };
    for (let n = 0; n < 500; n++)
      car = stepCar(car, trafficInput(car, agent, time, 0.02, []), 0.02);
    expect(car.x).toBeLessThan(goal.x + 0.2);
    expect(car.speed).toBeLessThan(0.5);
    while (signalAt(time, goal.junction!).ew !== 'green') time += 0.1;
    for (let n = 0; n < 120; n++)
      car = stepCar(car, trafficInput(car, agent, time, 0.02, []), 0.02);
    expect(car.speed).toBeGreaterThan(1);
    expect(car.x).toBeGreaterThan(goal.x);
  });
  it.each(['hatch', 'suv'] as const)(
    'drives %s round real intersections without cutting corners or resetting position',
    (model) => {
      const route = laneCircuit([
        { x: 29, z: 28 },
        { x: 101, z: 28 },
        { x: 101, z: -36 },
        { x: 29, z: -36 },
      ]);
      const agent: TrafficAgent = {
        route,
        goal: 12,
        waiting: null,
        blockedFor: 0,
      };
      let car: CarState = {
          x: 40,
          z: 26.25,
          yaw: Math.PI / 2,
          speed: 0,
          model,
        },
        maxTurn = 0;
      for (let n = 0; n < 14000; n++) {
        car = stepCar(car, trafficInput(car, agent, n * 0.02, 0.02, []), 0.02);
        expect(vehicleBlocked(car.x, car.z, car.yaw, model)).toBe(false);
        maxTurn = Math.max(maxTurn, Math.abs(car.yaw - Math.PI / 2));
      }
      expect(maxTurn).toBeGreaterThan(Math.PI);
      expect(agent.blockedFor).toBeLessThan(10);
    },
  );
});
describe('connected extension and scalable resident plans', () => {
  it('keeps the northern road connected and every new building physically present', () => {
    let p = { x: 101, z: -108 };
    for (let i = 0; i < 1440; i++) p = moveWithCollision(p, 0, -0.05);
    expect(p.z).toBeCloseTo(-180, 3);
    for (const b of WORLD_PARCELS.filter(
      (p) => p.z < -136 && p.style !== 'park',
    ))
      expect(isBlocked(b.x, b.z)).toBe(true);
  });
  it('budgets district/time density and generates obstruction-free destinations', () => {
    expect(populationBudget('Northgate Centre', 12)).toBeGreaterThan(
      populationBudget('Linden Suburbs', 12),
    );
    expect(populationBudget('Northgate Centre', 23)).toBeLessThan(
      populationBudget('Northgate Centre', 12),
    );
    expect(populationPlans().length).toBeGreaterThan(20);
    for (const p of populationPlans())
      for (const q of p.route) expect(isBlocked(q.x, q.z)).toBe(false);
    expect(simulationTier(200)).toBe('dormant');
  });
});

describe('traffic scenarios beyond a single green lamp', () => {
  it('stops the real front bumper before the painted line with a following vehicle queue', () => {
    const route = laneCircuit([
      { x: 29, z: 28 },
      { x: 101, z: 28 },
      { x: 101, z: -36 },
      { x: 29, z: -36 },
    ]);
    const goal = route.findIndex(
      (p) => p.junction?.x === 101 && p.junction.z === 28,
    );
    let time = 0;
    while (signalAt(time, route[goal].junction!).ew !== 'red') time += 0.1;
    const agent = (): TrafficAgent => ({
      route,
      goal,
      waiting: null,
      blockedFor: 0,
    });
    const agents = [agent(), agent()];
    let cars: CarState[] = [
      { x: 69, z: 26.25, yaw: Math.PI / 2, speed: 5, model: 'suv' },
      { x: 55, z: 26.25, yaw: Math.PI / 2, speed: 5, model: 'hatch' },
    ];
    for (let n = 0; n < 700; n++)
      cars = cars.map((c, i) =>
        stepCar(
          c,
          trafficInput(
            c,
            agents[i],
            time,
            0.02,
            cars.filter((_, j) => j !== i).map((c) => ({ ...c, radius: 1.85 })),
          ),
          0.02,
        ),
      );
    expect(cars[0].x + 2.133).toBeLessThan(101 - 8.1);
    expect(cars[0].x - cars[1].x).toBeGreaterThan(4.3);
    expect(cars.every((c) => Math.abs(c.speed) < 0.3)).toBe(true);
    while (signalAt(time, route[goal].junction!).ew !== 'green') time += 0.1;
    for (let n = 0; n < 200; n++)
      cars = cars.map((c, i) =>
        stepCar(
          c,
          trafficInput(
            c,
            agents[i],
            time,
            0.02,
            cars.filter((_, j) => j !== i).map((c) => ({ ...c, radius: 1.85 })),
          ),
          0.02,
        ),
      );
    expect(cars.every((c) => c.speed > 1)).toBe(true);
  });
  it('brakes for distant yellow but commits a too-close approach and clears the turn', () => {
    const route = laneCircuit([
      { x: 29, z: 28 },
      { x: 101, z: 28 },
      { x: 101, z: -36 },
      { x: 29, z: -36 },
    ]);
    const goal = route.findIndex(
        (p) => p.junction?.x === 101 && p.junction.z === 28,
      ),
      target = route[goal];
    let time = 0;
    while (signalAt(time, target.junction!).ew !== 'yellow') time += 0.1;
    const far: TrafficAgent = { route, goal, waiting: null, blockedFor: 0 };
    trafficInput(
      { x: 60, z: 26.25, yaw: Math.PI / 2, speed: 5, model: 'hatch' },
      far,
      time,
      0.02,
      [],
    );
    expect(far.committedGoal).toBeUndefined();
    const near: TrafficAgent = { route, goal, waiting: null, blockedFor: 0 };
    const input = trafficInput(
      {
        x: target.x - 0.8,
        z: 26.25,
        yaw: Math.PI / 2,
        speed: 5,
        model: 'hatch',
      },
      near,
      time,
      0.02,
      [],
    );
    expect(near.goal).toBeGreaterThan(goal);
    expect(input.brake).toBe(true); // still slows safely for the corner
    expect(near.waiting).not.toBe('signal');
  });
  it('backs off a physical stall only with a clear rear, never through an occupied lane', () => {
    const route = [
        { x: 20, z: 0 },
        { x: 40, z: 0 },
      ],
      agent: TrafficAgent = { route, goal: 0, waiting: null, blockedFor: 6.1 };
    const car: CarState = { x: 0, z: 0, yaw: Math.PI / 2, speed: 0 };
    expect(trafficInput(car, agent, 0, 0.02, []).throttle).toBeLessThan(0);
    expect(agent.waiting).toBe('recovery');
    expect(
      trafficInput(car, agent, 0, 0.02, [{ x: -2, z: 0, radius: 1.85 }]).brake,
    ).toBe(true);
  });
});

it('retires distant parked/moving renderers with hysteresis but never the occupied car', () => {
  expect(vehicleRenderWanted(210, false, true)).toBe(false);
  expect(vehicleRenderWanted(175, false, true)).toBe(true);
  expect(vehicleRenderWanted(175, false, false)).toBe(false);
  expect(vehicleRenderWanted(150, false, false)).toBe(true);
  expect(vehicleRenderWanted(500, true, false)).toBe(true);
});

describe('M3 contextual target dispatch', () => {
  it('keeps all options, prioritizes usable targets and revalidates stale UI dispatch', () => {
    const registry = new InteractionRegistry();
    let used = '',
      near = true;
    registry.register(() =>
      near
        ? [
            {
              id: 'seat',
              position: { x: 0, z: 1 },
              radius: 2,
              priority: 4,
              label: 'Sit',
              disabled: 'Occupied',
              perform() {
                used = 'seat';
              },
            },
            {
              id: 'resident',
              position: { x: 0, z: 1 },
              radius: 2,
              priority: 3,
              label: 'Talk',
              perform() {
                used = 'resident';
              },
            },
            {
              id: 'vehicle',
              position: { x: 1, z: 0 },
              radius: 4.4,
              priority: 2,
              label: 'Enter hatchback',
              perform() {
                used = 'vehicle';
              },
            },
          ]
        : [],
    );
    expect(registry.available({ x: 0, z: 0 }).map((i) => i.id)).toEqual([
      'resident',
      'vehicle',
      'seat',
    ]);
    expect(registry.trigger('seat', { x: 0, z: 0 })).toBe(false);
    expect(used).toBe('');
    expect(registry.trigger('vehicle', { x: 0, z: 0 })).toBe(true);
    expect(used).toBe('vehicle');
    near = false;
    expect(registry.trigger('vehicle', { x: 0, z: 0 })).toBe(false);
  });
  it('rejects invalid targets, respects facing/range and unregisters without leftovers', () => {
    const registry = new InteractionRegistry();
    const action = {
      id: 'a',
      label: 'Talk',
      position: { x: 0, z: 1 },
      directional: true,
      radius: 2,
      priority: 1,
      perform() {},
    };
    const off = registry.register(() => [
      action,
      { ...action, id: 'nan', position: { x: NaN, z: 0 } },
    ]);
    expect(registry.available({ x: 0, z: 0 }, { x: 0, z: -1 })).toEqual([]);
    expect(registry.trigger('a', { x: 0, z: 5 })).toBe(false);
    expect(registry.available({ x: 0, z: 0 }, { x: 0, z: 1 })).toHaveLength(1);
    off();
    expect(registry.available({ x: 0, z: 0 })).toEqual([]);
  });
});
