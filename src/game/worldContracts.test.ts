import { driverSeat } from './vehicleSeat';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { roadAnchor, cityRoute } from './navigation';
import {
  AVENUES_X,
  AVENUES_Z,
  WORLD_BOUNDS,
  WORLD_PARCELS,
  MARKET_WALK_ROUTE,
} from './cityLayout';
import { isBlocked, moveWithCollision } from './movement';
function glb(file: string) {
  const b = readFileSync(
    new URL('../../public/assets/' + file, import.meta.url),
  );
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
}
describe('shared world and asset contracts', () => {
  it('places the occupant at model-specific seats in world yaw, without hiding the avatar', () => {
    const car = { x: 18, z: 28, yaw: Math.PI / 2, speed: 0 };
    expect(driverSeat(car, 'concept', -0.15)).toEqual({
      x: 18,
      z: 28,
      y: -0.15,
    });
    const suv = driverSeat(car, 'suv', -0.15);
    expect(suv.x).toBeCloseTo(18);
    expect(suv.z).toBeCloseTo(28.344);
    expect(suv.y).toBeCloseTo(0.02);
  });

  it('projects destinations onto the implemented road graph and routes without invented diagonal roads', () => {
    const target = roadAnchor({ x: 136, z: 274 });
    expect(AVENUES_X.includes(target.x) || AVENUES_Z.includes(target.z)).toBe(
      true,
    );
    const route = cityRoute({ x: 0, z: 18 }, target);
    expect(route.length).toBeGreaterThan(2);
    expect(route.at(-1)).toEqual(target);
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1],
        b = route[i];
      expect(a.x === b.x || a.z === b.z).toBe(true);
      for (let t = 0; t <= 1; t += 0.02)
        expect(isBlocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)).toBe(
          false,
        );
    }
  });
  it('walks to the new southern cross street continuously', () => {
    let p = { x: 101, z: 212 };
    for (let i = 0; i < 1440; i++) p = moveWithCollision(p, 0, 0.05);
    expect(p.z).toBeCloseTo(284, 4);
    expect(WORLD_BOUNDS.maxZ).toBe(452);
  });
  it('preserves floating point near geometry, quantization declarations and the real seated player clip', () => {
    const city = glb('world/city.glb');
    expect(city.extensionsRequired).toContain('KHR_mesh_quantization');
    for (const m of city.meshes)
      for (const p of m.primitives)
        expect(city.accessors[p.attributes.POSITION].componentType).toBe(5126);
    const hero = glb('world/hero.glb');
    expect(
      hero.animations.some((a: { name: string }) => a.name === 'Sit'),
    ).toBe(true);
  });
  it('exports full-skeleton sports/urban steering samples and a static bench pose', () => {
    const d = glb('world/hero.glb');
    for (const name of ['Sit', 'SitUrban', 'SitBench']) {
      const a = d.animations.find((a: { name: string }) => a.name === name);
      expect(a).toBeDefined();
      expect(a.channels.length).toBeGreaterThan(60);
      expect(
        a.channels.some(
          (c: { target: { path: string; node: number } }) =>
            c.target.path === 'translation' &&
            d.nodes[c.target.node].name === 'Bip01',
        ),
      ).toBe(true);
      for (const sampler of a.samplers)
        expect(d.accessors[sampler.output].count).toBe(
          name === 'SitBench' ? 2 : 9,
        );
    }
  });
  it('leaves actual market colonnades continuously walkable behind their columns', () => {
    for (const p of WORLD_PARCELS.filter((p) => p.style === 'arcade')) {
      const z = p.z + p.d / 2 - 2.2;
      for (let x = p.x - p.w / 2 + 1; x < p.x + p.w / 2 - 1; x += 0.2)
        expect(isBlocked(x, z), p.id).toBe(false);
    }
    for (let i = 0; i < MARKET_WALK_ROUTE.length; i++) {
      const a = MARKET_WALK_ROUTE[i],
        b = MARKET_WALK_ROUTE[(i + 1) % MARKET_WALK_ROUTE.length];
      for (let t = 0; t <= 1; t += 0.005)
        expect(
          isBlocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t),
          `market commute ${a.x + (b.x - a.x) * t},${a.z + (b.z - a.z) * t}`,
        ).toBe(false);
    }
  });
  it('packages genuinely different wheelbase/coachwork assets, not colour variants of the concept', () => {
    const a = glb('city/touring-suv.glb'),
      b = glb('city/metro-hatch.glb');
    expect(a.asset.copyright).toContain('Original');
    expect(b.asset.copyright).toContain('Original');
    expect(
      a.nodes.find((n: { name: string }) => n.name === 'WheelFrontL')
        .translation[2],
    ).not.toEqual(
      b.nodes.find((n: { name: string }) => n.name === 'WheelFrontL')
        .translation[2],
    );
    for (const doc of [a, b]) {
      expect(
        doc.nodes.some((n: { name: string }) => n.name === 'SteeringWheel'),
      ).toBe(true);
      expect(doc.extensionsUsed).toContain('KHR_materials_clearcoat');
      expect(
        doc.materials.some(
          (m: { alphaMode: string }) => m.alphaMode === 'BLEND',
        ),
      ).toBe(true);
    }
  });
  it('ships distinct licensed skinned adult outfits with motion and lossless hair masks', () => {
    for (const id of ['04', '08', '07', '01']) {
      const d = glb('city/pedestrian-adult-' + id + '.glb');
      expect(d.skins).toHaveLength(1);
      for (const m of d.materials.filter(
        (m: { alphaMode: string }) => m.alphaMode === 'MASK',
      )) {
        const texture =
          d.textures[m.pbrMetallicRoughness.baseColorTexture.index];
        const image =
          d.images[
            texture.extensions?.EXT_texture_webp?.source ?? texture.source
          ];
        expect(['image/png', 'image/webp']).toContain(image.mimeType);
      }
      expect(d.animations.map((a: { name: string }) => a.name).sort()).toEqual([
        'Idle',
        'Run',
        ...(id === '08' ? [] : ['Sit']),
        'SitBench',
        ...(id === '08' ? [] : ['SitUrban']),
        'Walk',
      ]);
      expect(
        d.materials.some((m: { name: string }) =>
          m.name.startsWith(
            (
              {
                '04': 'f004',
                '08': 'm014',
                '07': 'f007',
                '01': 'm002',
              } as Record<string, string>
            )[id],
          ),
        ),
      ).toBe(true);
    }
  });
});
