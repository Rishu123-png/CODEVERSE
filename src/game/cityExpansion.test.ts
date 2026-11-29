import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import {
  WORLD_BOUNDS,
  WORLD_PARCELS,
  EXTENSION_BLOCKS,
  EXTENSION_PARKS,
  LIBRARY_PROPS,
  parcelFootprints,
  roadDistance,
  EXTENSION_PARKING,
} from './cityLayout';
import {
  DISTRICT_DENSITY,
  populationPlans,
  populationBudget,
  residentActive,
  residentDwell,
} from './population';
import { clearWalkSegment, sidewalkNetwork, sidewalkPath } from './sidewalks';
import { FootprintIndex } from './spatialIndex';
import { CITY_SEATS } from './interactions';
import { isBlocked } from './movement';

describe('connected developed city extension', () => {
  it('more than doubles the bounded area and develops every added street block', () => {
    const b = WORLD_BOUNDS;
    expect(
      ((b.maxX - b.minX) * (b.maxZ - b.minZ)) / (540 * 512),
    ).toBeGreaterThan(2.3);
    expect(EXTENSION_BLOCKS).toHaveLength(72);
    for (const block of EXTENSION_BLOCKS) {
      const parcels = WORLD_PARCELS.filter((p) =>
        p.id.startsWith(block.id + ' '),
      );
      expect(parcels.length, block.id).toBeGreaterThan(0);
      for (const p of parcels)
        for (const f of parcelFootprints(p)) {
          for (const x of [f.x - f.w / 2, f.x + f.w / 2])
            for (const z of [f.z - f.d / 2, f.z + f.d / 2])
              expect(roadDistance(x, z), p.id).toBeGreaterThan(1);
        }
    }
    expect(new Set(WORLD_PARCELS.map((p) => p.id)).size).toBe(
      WORLD_PARCELS.length,
    );
  });
  it('retains open parks, tangible benches, forecourt parking and licensed plot replacements', () => {
    expect(EXTENSION_PARKS).toHaveLength(6);
    for (const p of EXTENSION_PARKS) {
      expect(parcelFootprints(p)).toHaveLength(0);
      expect(isBlocked(p.x, p.z), p.id).toBe(false);
      expect(
        CITY_SEATS.filter((s) => s.z === p.z && Math.abs(s.x - p.x) < p.w / 2),
      ).toHaveLength(2);
    }
    expect(EXTENSION_PARKING.length).toBeGreaterThan(10);
    expect(
      WORLD_PARCELS.filter((p) => p.asset)
        .map((p) => p.asset)
        .sort(),
    ).toEqual([
      'art-deco-cinema.glb',
      'boutique-hotel.glb',
      'country-farmhouse.glb',
    ]);
    for (const prop of LIBRARY_PROPS)
      expect(
        WORLD_PARCELS.some((p) => prop.id.startsWith(p.id + ' ')),
        prop.id,
      ).toBe(true);
  });
  it('ships byte-verified sources with compatible, separate character rigs and clips', () => {
    const sources = JSON.parse(
      readFileSync('public/assets/library/provenance.json', 'utf8'),
    ) as { file: string; sha256: string; license: string; author: string }[];
    for (const s of sources) {
      const b = readFileSync('public/assets/library/' + s.file);
      expect(createHash('sha256').update(b).digest('hex')).toBe(s.sha256);
      expect(s.license).toBe('CC BY 4.0');
      expect(s.author).toBe('vinish.dev');
      const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
      if (
        s.file.includes('overcoat') ||
        s.file.includes('shawl') ||
        s.file.includes('gardener')
      ) {
        expect(j.skins[0].joints).toHaveLength(17);
        expect(j.nodes.some((n: { name: string }) => n.name === 'Hand_R')).toBe(
          true,
        );
        expect(
          j.animations.map((a: { name: string }) => a.name).sort(),
        ).toEqual(['Idle', 'Run', 'Walk']);
      }
    }
    const chunks = JSON.parse(
      readFileSync('public/assets/city/world-manifest.json', 'utf8'),
    ) as { url: string; lodUrl: string; bytes: number; lodBytes: number }[];
    expect(chunks.length).toBeGreaterThan(30);
    for (const c of chunks)
      for (const url of [c.url, c.lodUrl]) {
        const packed = readFileSync('public' + url),
          glb = gunzipSync(packed);
        expect(glb.subarray(0, 4).toString()).toBe('glTF');
        expect(glb.readUInt32LE(8)).toBe(glb.length);
      }
  });
});
describe('district population and shared navigation', () => {
  it('routes all residents on clear sidewalk edges, not through blocks or grass shortcuts', () => {
    const plans = populationPlans();
    expect(plans.length).toBeGreaterThan(400);
    for (const district of Object.keys(DISTRICT_DENSITY).filter(
      (d) => d !== 'Central Plaza',
    ))
      expect(
        plans.filter((p) => p.district === district).length,
        district,
      ).toBeGreaterThan(4);
    expect(new Set(plans.map((p) => p.appearance)).size).toBe(8);
    for (const p of plans)
      for (let i = 0; i < p.route.length; i++)
        expect(
          clearWalkSegment(p.route[i], p.route[(i + 1) % p.route.length]),
          `resident ${p.id}`,
        ).toBe(true);
    const points = [...sidewalkNetwork().points.values()];
    expect(sidewalkPath(points[0], points.at(-1)!).length).toBeGreaterThan(20);
  });
  it('changes actual admission and dwell by role, district and time without deleting close actors', () => {
    const worker = populationPlans().find((p) => p.role === 'worker')!;
    expect(residentActive(worker, 3)).toBe(false);
    expect(residentActive(worker, 8)).toBe(true);
    expect(residentDwell(worker, 8)).toBeLessThan(residentDwell(worker, 18));
    expect(populationBudget('Eastgate Business', 12)).toBeGreaterThan(
      populationBudget('Eastgate Business', 22),
    );
    expect(populationBudget('Alder Heights', 18)).toBeGreaterThan(
      populationBudget('Alder Heights', 12),
    );
  });
  it('indexes padded large solids across cell boundaries, including negative coordinates', () => {
    const p = { x: -24, z: 0, w: 100, d: 20 },
      index = new FootprintIndex([p], 4);
    for (let x = -77; x < 30; x++) expect(index.at(x, 0)).toContain(p);
    expect(index.at(100, 0)).not.toContain(p);
  });
});
