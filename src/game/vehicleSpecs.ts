import type { VehicleModel } from './vehicleProfiles';
/** SI units. Only classes with real packaged models are exposed to spawning. */
export interface VehicleSpec {
  class: 'sports' | 'suv' | 'hatchback';
  maxSpeed: number;
  reverseSpeed: number;
  mass: number;
  driveForce: number;
  brakeForce: number;
  drag: number;
  steeringLimit: number;
  steeringResponse: number;
  wheelbase: number;
  grip: number;
  suspension: {
    frequency: number;
    damping: number;
    travel: number;
    rideHeight: number;
  };
  ai: { preferredSpeed: number; headway: number; caution: number };
}
export const VEHICLE_SPECS: Record<VehicleModel, VehicleSpec> = {
  concept: {
    class: 'sports',
    maxSpeed: 220 / 3.6,
    reverseSpeed: 7,
    mass: 1420,
    driveForce: 10800,
    brakeForce: 15600,
    drag: 0.11,
    steeringLimit: 0.48,
    steeringResponse: 8.5,
    wheelbase: 2.7,
    grip: 1.02,
    suspension: { frequency: 3.3, damping: 0.9, travel: 0.07, rideHeight: 0 },
    ai: { preferredSpeed: 1, headway: 1.4, caution: 1 },
  },
  hatch: {
    class: 'hatchback',
    maxSpeed: 140 / 3.6,
    reverseSpeed: 5.5,
    mass: 1080,
    driveForce: 5100,
    brakeForce: 9800,
    drag: 0.075,
    steeringLimit: 0.59,
    steeringResponse: 11,
    wheelbase: 2.135,
    grip: 0.88,
    suspension: { frequency: 2.6, damping: 0.85, travel: 0.1, rideHeight: 0 },
    ai: { preferredSpeed: 0.92, headway: 1.6, caution: 1.1 },
  },
  suv: {
    class: 'suv',
    maxSpeed: 190 / 3.6,
    reverseSpeed: 5,
    mass: 2140,
    driveForce: 7900,
    brakeForce: 17100,
    drag: 0.15,
    steeringLimit: 0.6,
    steeringResponse: 5.5,
    wheelbase: 2.69,
    grip: 0.81,
    suspension: { frequency: 1.9, damping: 0.9, travel: 0.15, rideHeight: 0 },
    ai: { preferredSpeed: 0.86, headway: 1.9, caution: 1.2 },
  },
};
export function vehicleSteering(
  model: VehicleModel,
  speed: number,
  input: number,
) {
  const s = VEHICLE_SPECS[model];
  return (
    (Math.max(-1, Math.min(1, input)) * s.steeringLimit) /
    (1 + (Math.abs(speed) / 10) ** 1.6)
  );
}
/** A force curve with a distinct high-speed tail, rather than one shared speed cap. */
export function integratePowertrain(
  speed: number,
  throttle: number,
  brake: boolean,
  dt: number,
  model: VehicleModel,
  boost = false,
) {
  const s = VEHICLE_SPECS[model],
    topSpeed = boost ? s.maxSpeed * 1.24 : s.maxSpeed,
    forceMul = boost ? 1.65 : 1,
    ratio = Math.min(1, Math.abs(speed) / topSpeed);
  let acceleration =
    ((throttle * s.driveForce * forceMul) / s.mass) *
      (1 - 0.72 * ratio ** 1.3) -
    (Math.sign(speed) * s.drag * speed * speed) / s.mass;
  if (brake || throttle * speed < 0)
    acceleration -=
      ((Math.sign(speed) * s.brakeForce) / s.mass) * (brake ? 1 : 0.65);
  if (!throttle)
    acceleration -= Math.sign(speed) * (0.22 + Math.abs(speed) * 0.025);
  let result = speed + acceleration * dt;
  if ((brake || !throttle) && result * speed < 0) result = 0;
  return Math.max(-s.reverseSpeed, Math.min(topSpeed, result));
}
