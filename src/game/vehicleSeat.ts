import { VEHICLE_PROFILES, vehiclePoint } from './vehicleProfiles';
import type { CarState } from './citySimulation';
/** Authored seat hardpoints in metres. Avatar Sit translation is part of the
 * pose; car local coordinates and world yaw must not be mixed. */
export function driverSeat(
  car: CarState,
  model: 'concept' | 'suv' | 'hatch',
  ground: number,
) {
  return vehiclePoint(car, VEHICLE_PROFILES[model].seat, ground);
}
