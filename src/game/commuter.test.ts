import { describe, expect, it } from 'vitest';
import {
  CommuterJourney,
  COMMUTER_TRIP,
  ParkingReservations,
  commuterRoute,
} from './commuter';
import { stepCar, vehicleBlocked, type CarState } from './citySimulation';
import { trafficInput, type TrafficAgent } from './traffic';

describe('owned commuter trip', () => {
  it('leases parking exclusively and does not alight through an occupied exit', () => {
    const p = new ParkingReservations();
    expect(p.reserve('bay', 'a')).toBe(true);
    expect(p.reserve('bay', 'b')).toBe(false);
    p.release('bay', 'b');
    expect(p.owner('bay')).toBe('a');
    p.release('bay', 'a');
    expect(p.reserve('bay', 'b')).toBe(true);
    const trip = new CommuterJourney();
    const facts = {
      atDoor: false,
      parked: false,
      exitClear: true,
      distanceToParking: 200,
    };
    trip.step(5, facts);
    expect(trip.phase).toBe('approaching');
    trip.step(0.01, { ...facts, atDoor: true });
    expect(trip.phase).toBe('boarding');
    trip.step(0.5, facts);
    expect(trip.phase).toBe('boarding');
    trip.step(0.5, facts);
    expect(trip.phase).toBe('driving');
    expect(trip.parking.owner(COMMUTER_TRIP.origin)).toBeUndefined();
    expect(trip.parking.owner(COMMUTER_TRIP.destination)).toBe(
      COMMUTER_TRIP.owner,
    );
    trip.step(1, { ...facts, distanceToParking: 15 });
    expect(trip.phase).toBe('parking');
    trip.step(2, { ...facts, parked: true, exitClear: false });
    expect(trip.phase).toBe('parking');
    trip.step(0.1, { ...facts, parked: true });
    expect(trip.phase).toBe('alighting');
    trip.step(1, { ...facts, parked: true, exitClear: false });
    expect(trip.phase).toBe('alighting');
    trip.step(0.1, { ...facts, parked: true });
    expect(trip.phase).toBe('on-foot');
  });
  it.each(['hatch', 'suv'] as const)(
    'physically drives %s from an actual bay through signal lanes into the destination bay',
    (model) => {
      const route = commuterRoute(),
        agent: TrafficAgent = { route, goal: 0, waiting: null, blockedFor: 0 };
      let car: CarState = { x: -206, z: -195, yaw: 0, speed: 0, model },
        parked = false;
      const phases = new Set<number>();
      for (let n = 0; n < 24000; n++) {
        const prev = car;
        car = stepCar(car, trafficInput(car, agent, n * 0.02, 0.02, []), 0.02);
        expect(Math.hypot(car.x - prev.x, car.z - prev.z)).toBeLessThan(0.35);
        expect(vehicleBlocked(car.x, car.z, car.yaw, model)).toBe(false);
        phases.add(agent.goal);
        if (
          agent.goal === route.length - 1 &&
          Math.hypot(car.x + 136, car.z + 195) < 0.8 &&
          Math.abs(car.speed) < 0.3
        ) {
          parked = true;
          break;
        }
      }
      expect(
        parked,
        JSON.stringify({
          car,
          goal: agent.goal,
          target: route[agent.goal],
          blocked: agent.blockedFor,
        }),
      ).toBe(true);
      expect(phases.size).toBeGreaterThan(40);
      expect(Math.cos(car.yaw)).toBeLessThan(-0.95);
      // A terminal stop must never wrap back to the origin route.
      for (let n = 0; n < 100; n++)
        car = stepCar(
          car,
          trafficInput(car, agent, 600 + n * 0.02, 0.02, []),
          0.02,
        );
      expect(agent.goal).toBe(route.length - 1);
      expect(Math.abs(car.speed)).toBeLessThan(0.3);
    },
  );
});
