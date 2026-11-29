export type VehicleModel = 'concept' | 'suv' | 'hatch';
/** Metres in the rendered vehicle's local frame (GLBs are placed at scale .86).
 * Camera eyes, contact hulls and driver placement are deliberately separate. */
export const VEHICLE_PROFILES = {
  concept: {
    halfWidth: 1.04,
    halfLength: 1.874,
    offsetZ: 0.205,
    roof: 0.99,
    eye: { x: 0, y: 0.845, z: 0.5 },
    seat: { x: 0, y: 0, z: 0 },
    wheel: { x: 0, y: 0.56, z: 0.81 },
    wheelRadius: 0.15,
  },
  suv: {
    halfWidth: 0.91,
    halfLength: 2.133,
    offsetZ: 0,
    roof: 1.53,
    eye: { x: -0.344, y: 1.12, z: 0.27 },
    seat: { x: -0.344, y: 0.17, z: 0 },
    wheel: { x: -0.344, y: 0.774, z: 0.482 },
    wheelRadius: 0.146,
  },
  hatch: {
    halfWidth: 0.82,
    halfLength: 1.694,
    offsetZ: 0,
    roof: 1.28,
    eye: { x: -0.344, y: 1.1, z: -0.01 },
    seat: { x: -0.344, y: 0.17, z: -0.2752 },
    wheel: { x: -0.344, y: 0.774, z: 0.206 },
    wheelRadius: 0.146,
  },
} satisfies Record<
  VehicleModel,
  {
    halfWidth: number;
    halfLength: number;
    offsetZ: number;
    roof: number;
    eye: { x: number; y: number; z: number };
    seat: { x: number; y: number; z: number };
    wheel: { x: number; y: number; z: number };
    wheelRadius: number;
  }
>;
export function vehiclePoint(
  car: { x: number; z: number; yaw: number },
  p: { x: number; y: number; z: number },
  ground: number,
) {
  return {
    x: car.x + Math.cos(car.yaw) * p.x + Math.sin(car.yaw) * p.z,
    y: ground + p.y,
    z: car.z - Math.sin(car.yaw) * p.x + Math.cos(car.yaw) * p.z,
  };
}
