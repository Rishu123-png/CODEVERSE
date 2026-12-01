import { WORLD_BOUNDS } from './cityLayout';
/** Shared geographical context for renderer + both maps. Existing traversable
 * bounds stay fixed; no invented roads, airports or walkable ocean. */
const b = WORLD_BOUNDS;
export const GEOGRAPHY_CENTER = {
  x: (b.minX + b.maxX) / 2,
  z: (b.minZ + b.maxZ) / 2,
};
export const COAST_SEGMENTS = 768;
export function coastlineSample(i: number) {
  const angle = (i / COAST_SEGMENTS) * Math.PI * 2,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const radius = Math.min(
    (b.maxX - b.minX) / 2 / Math.max(0.00001, Math.abs(c)),
    (b.maxZ - b.minZ) / 2 / Math.max(0.00001, Math.abs(s)),
  );
  const margin =
    38 +
    Math.sin(angle * 3 + 0.8) * 14 +
    Math.sin(angle * 7) * 7 +
    Math.sin(angle * 13) * 3;
  return {
    inner: {
      x: GEOGRAPHY_CENTER.x + c * radius,
      z: GEOGRAPHY_CENTER.z + s * radius,
    },
    outer: {
      x: GEOGRAPHY_CENTER.x + c * (radius + margin),
      z: GEOGRAPHY_CENTER.z + s * (radius + margin),
    },
  };
}
/** Rendered beach/water boundary. Both atlas polygons and terrain use this exact profile. */
export function coastalPoint(i: number, t: number) {
  const { inner, outer } = coastlineSample(i);
  // Continuous C1 profile, in metres: no step changes between material rings.
  // Long-wave dunes use physical coordinates, not perimeter indices (whose
  // spacing changes dramatically near the rectangular city's corners).
  const x = inner.x + (outer.x - inner.x) * t,
    z = inner.z + (outer.z - inner.z) * t,
    smooth = (v: number) => {
      const u = Math.max(0, Math.min(1, v));
      return u * u * (3 - 2 * u);
    },
    dune = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2,
    height =
      -0.39 -
      0.23 * smooth(t) +
      dune *
        (0.7 +
          0.22 * Math.sin(x * 0.045 + z * 0.029) +
          0.12 * Math.cos(z * 0.073 - x * 0.021)) -
      1.08 * smooth((t - 1) / 0.16);

  return {
    x: inner.x + (outer.x - inner.x) * t,
    z: inner.z + (outer.z - inner.z) * t,
    y: height,
  };
}
export const COASTLINE = Array.from(
  { length: COAST_SEGMENTS },
  (_, i) => coastlineSample(i).outer,
);
export function insideCity(p: { x: number; z: number }) {
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.z) &&
    p.x >= b.minX &&
    p.x <= b.maxX &&
    p.z >= b.minZ &&
    p.z <= b.maxZ
  );
}
export const MAPPED_WATER = [
  { id: 'River Gardens reflecting pool', x: 67, z: 177, w: 6.2, d: 28.2 },
  { id: 'Arts garden basin', x: 44, z: 9, w: 5.8, d: 5.2 },
];
