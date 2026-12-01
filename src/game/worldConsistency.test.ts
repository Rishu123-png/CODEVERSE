import { expect, it } from 'vitest';
import { WORLD_PARCELS, WORLD_BOUNDS } from './cityLayout';
import { cityRoute } from './navigation';
import { isBlocked } from './movement';
import { CITY_ARRIVAL } from './driveObjective';
import { coastalPoint, COAST_SEGMENTS, COASTLINE } from './worldGeography';

it('routes every map parcel approach from Central Plaza on collision-free real streets', () => {
  const destinations = [
    CITY_ARRIVAL,
    ...WORLD_PARCELS.map((p) => ({ x: p.x, z: p.z + p.d / 2 + 2 })),
  ];
  for (const p of destinations) {
    const route = cityRoute({ x: 0, z: 28 }, p);
    expect(route.length, JSON.stringify(p)).toBeGreaterThan(1);
    for (let k = 1; k < route.length; k++) {
      const a = route[k - 1],
        b = route[k],
        n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
      for (let j = 0; j <= n; j++)
        expect(
          isBlocked(a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n),
          `${JSON.stringify(p)} segment ${k} sample ${j}`,
        ).toBe(false);
    }
  }
});

it('keeps the rendered shore identical to map points, with a continuous beach profile and finite upward slope', () => {
  for (let i = 0; i < COAST_SEGMENTS; i += 7) {
    const edge = coastalPoint(i, 1);
    expect(edge.x).toBe(COASTLINE[i].x);
    expect(edge.z).toBe(COASTLINE[i].z);
    expect(edge.y).toBeCloseTo(-0.62, 6);
    expect(
      edge.x < WORLD_BOUNDS.minX ||
        edge.x > WORLD_BOUNDS.maxX ||
        edge.z < WORLD_BOUNDS.minZ ||
        edge.z > WORLD_BOUNDS.maxZ,
    ).toBe(true);
    for (const t of [0.18, 0.2, 0.46, 0.5, 0.72, 0.8, 1]) {
      const a = coastalPoint(i, t - 0.0001),
        b = coastalPoint(i, t + 0.0001);
      expect(Math.abs(a.y - b.y)).toBeLessThan(0.003);
    }
  }
});
