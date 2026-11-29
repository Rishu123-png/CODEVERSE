import { SOLID_INDEX, TRUNK_INDEX } from './movement';
import { WORLD_BOUNDS } from './cityLayout';
import { VEHICLE_PROFILES, type VehicleModel } from './vehicleProfiles';
export interface Hull {
  x: number;
  z: number;
  yaw: number;
  model?: VehicleModel;
}
const dimensions = (car: Hull) => VEHICLE_PROFILES[car.model ?? 'concept'];
export function carPolygon(car: Hull) {
  const p = dimensions(car),
    s = Math.sin(car.yaw),
    c = Math.cos(car.yaw);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, z]) => ({
    x: car.x + c * x * p.halfWidth + s * (z * p.halfLength + p.offsetZ),
    z: car.z - s * x * p.halfWidth + c * (z * p.halfLength + p.offsetZ),
  }));
}
export function polygonsOverlap(
  a: { x: number; z: number }[],
  b: { x: number; z: number }[],
) {
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const u = poly[i],
        v = poly[(i + 1) % poly.length],
        nx = u.z - v.z,
        nz = v.x - u.x;
      const project = (p: { x: number; z: number }[]) =>
        p.map((v) => v.x * nx + v.z * nz);
      const A = project(a),
        B = project(b);
      if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A))
        return false;
    }
  return true;
}
export function carsOverlap(a: Hull, b: Hull) {
  return polygonsOverlap(carPolygon(a), carPolygon(b));
}
export function circleHitsCar(car: Hull, x: number, z: number, radius: number) {
  const p = dimensions(car),
    dx = x - car.x,
    dz = z - car.z,
    c = Math.cos(car.yaw),
    s = Math.sin(car.yaw);
  const X = dx * c - dz * s,
    Z = dx * s + dz * c - p.offsetZ;
  return (
    Math.hypot(
      Math.max(0, Math.abs(X) - p.halfWidth),
      Math.max(0, Math.abs(Z) - p.halfLength),
    ) < radius
  );
}
const landmark = [
  { x: -15.8, z: -24.3 },
  { x: 15.8, z: -24.3 },
  ...Array.from({ length: 17 }, (_, i) => {
    const x = 15.8 - (i * 31.6) / 16;
    return { x, z: Math.sqrt(22 * 22 - x * x) - 22 };
  }),
];
export function staticVehicleContact(car: Hull) {
  const poly = carPolygon(car),
    b = WORLD_BOUNDS;
  if (
    poly.some(
      (p) => p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ,
    )
  )
    return true;
  for (const rect of SOLID_INDEX.at(car.x, car.z)) {
    if (
      Math.hypot(car.x - rect.x, car.z - rect.z) >
      Math.hypot(rect.w, rect.d) / 2 + 3
    )
      continue;
    const q = [
      { x: rect.x - rect.w / 2, z: rect.z - rect.d / 2 },
      { x: rect.x + rect.w / 2, z: rect.z - rect.d / 2 },
      { x: rect.x + rect.w / 2, z: rect.z + rect.d / 2 },
      { x: rect.x - rect.w / 2, z: rect.z + rect.d / 2 },
    ];
    if (polygonsOverlap(poly, q)) return true;
  }
  if (
    TRUNK_INDEX.at(car.x, car.z).some((p) => circleHitsCar(car, p.x, p.z, 0.16))
  )
    return true;
  return polygonsOverlap(poly, landmark);
}
