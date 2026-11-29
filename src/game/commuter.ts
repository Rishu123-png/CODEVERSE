import { laneCircuit, type LanePoint } from './traffic';
import type { Position2 } from './movement';

export type CommuterPhase =
  'approaching' | 'boarding' | 'driving' | 'parking' | 'alighting' | 'on-foot';
export const COMMUTER_TRIP = {
  owner: 'resident-15',
  car: 12,
  origin: 'linden-parking-2',
  destination: 'linden-work-parking',
  approach: [
    { x: -209, z: -188.8 },
    { x: -208, z: -192 },
    { x: -207.9, z: -195 },
  ],
  destinationWalk: [
    { x: -134.1, z: -195 },
    { x: -132.3, z: -189.4 },
    { x: -149, z: -189.4 },
  ],
};
/** A leased parking place cannot be selected by two arriving owners. */
export class ParkingReservations {
  private claims = new Map<string, string>();
  reserve(id: string, owner: string) {
    const existing = this.claims.get(id);
    if (existing && existing !== owner) return false;
    this.claims.set(id, owner);
    return true;
  }
  owner(id: string) {
    return this.claims.get(id);
  }
  release(id: string, owner: string) {
    if (this.owner(id) === owner) this.claims.delete(id);
  }
}
function curve(
  from: Position2,
  control: Position2,
  to: Position2,
): LanePoint[] {
  return Array.from({ length: 12 }, (_, i) => {
    const t = (i + 1) / 12,
      u = 1 - t;
    return {
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      z: u * u * from.z + 2 * u * t * control.z + t * t * to.z,
      turn: true,
      speedLimit: 2.4,
    };
  });
}
/** First supported ownership trip: two real outer-road car parks linked by a
 * lane/signal route, not a car interpolated through buildings to its destination.
 * Both driveway mouths are authored from this same shared layout. */
export function commuterRoute(): LanePoint[] {
  const circuit = laneCircuit([
    { x: -245, z: -108 },
    { x: -101, z: -108 },
    { x: -101, z: -180 },
    { x: -245, z: -180 },
  ]);
  const start = circuit.findIndex(
    (p) => p.junction?.x === -245 && p.junction.z === -180,
  );
  const ordered = [...circuit.slice(start), ...circuit.slice(0, start)];
  const end = ordered.findIndex(
    (p) => Math.abs(p.x + 108) < 0.01 && Math.abs(p.z + 178.25) < 0.01,
  );
  if (start < 0 || end < 0) throw Error('Commuter lane connection missing');
  return [
    { x: -206, z: -187, turn: true, speedLimit: 2.4 },
    ...curve(
      { x: -206, z: -187 },
      { x: -206, z: -178.25 },
      { x: -214.75, z: -178.25 },
    ),
    ...ordered.slice(0, end + 1),
    { x: -129, z: -178.25, turn: true, speedLimit: 2.4 },
    ...curve(
      { x: -129, z: -178.25 },
      { x: -136, z: -178.25 },
      { x: -136, z: -185.25 },
    ),
    { x: -136, z: -189, turn: true, speedLimit: 1.4 },
    { x: -136, z: -195, stop: true, speedLimit: 1 },
  ];
}
export class CommuterJourney {
  phase: CommuterPhase = 'approaching';
  elapsed = 0;
  readonly parking = new ParkingReservations();
  constructor() {
    this.parking.reserve(COMMUTER_TRIP.origin, COMMUTER_TRIP.owner);
  }
  /** Caller supplies physical arrival/safe exit facts; this never teleports. */
  step(
    dt: number,
    facts: {
      atDoor: boolean;
      parked: boolean;
      exitClear: boolean;
      distanceToParking: number;
    },
  ) {
    this.elapsed += dt;
    const change = (phase: CommuterPhase) => {
      this.phase = phase;
      this.elapsed = 0;
    };
    switch (this.phase) {
      case 'approaching':
        if (
          facts.atDoor &&
          this.parking.reserve(COMMUTER_TRIP.destination, COMMUTER_TRIP.owner)
        )
          change('boarding');
        break;
      case 'boarding':
        if (this.elapsed >= 1) {
          this.parking.release(COMMUTER_TRIP.origin, COMMUTER_TRIP.owner);
          change('driving');
        }
        break;
      case 'driving':
        if (facts.distanceToParking < 20) change('parking');
        break;
      case 'parking':
        if (facts.parked && facts.exitClear) change('alighting');
        break;
      case 'alighting':
        if (this.elapsed >= 1 && facts.exitClear) change('on-foot');
        break;
    }
  }
}
