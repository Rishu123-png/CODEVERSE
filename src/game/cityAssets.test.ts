import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { WORLD_PARCELS } from './cityLayout';
function glb(relative: string) {
  const packed = readFileSync(
    new URL('../../public/assets/' + relative, import.meta.url),
  );
  const bytes = relative.endsWith('.gz') ? gunzipSync(packed) : packed;
  expect(bytes.subarray(0, 4).toString()).toBe('glTF');
  expect(bytes.readUInt32LE(4)).toBe(2);
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
}
describe('packaged city compatibility regressions', () => {
  it('keeps transparent PBR car glazing without the failing screen-space transmission pass', () => {
    const car = glb('city/concept-car.glb');
    expect(car.extensionsUsed).not.toContain('KHR_materials_transmission');
    const glass = car.materials.find(
      (m: { name: string }) => m.name === 'Glass',
    );
    expect(glass.alphaMode).toBe('BLEND');
    expect(glass.doubleSided).toBe(true);
    expect(glass.pbrMetallicRoughness.baseColorFactor[3]).toBeGreaterThan(0.1);
    expect(glass.pbrMetallicRoughness.baseColorFactor[3]).toBeLessThan(0.5);
    expect(car.meshes.length).toBeGreaterThan(50); // Integrity guard, not an appearance/FPS rating.
  });
  it('ships every declared new parcel and non-emissive park water in the actual city asset', () => {
    const city = glb('world/city.glb');
    const manifest = JSON.parse(
      readFileSync(
        new URL(
          '../../public/assets/city/world-manifest.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ) as { url: string }[];
    const chunks = manifest.map((c) => glb(c.url.replace('/assets/', '')));
    const nodes = [...city.nodes, ...chunks.flatMap((c) => c.nodes)];
    for (const p of WORLD_PARCELS)
      expect(
        nodes.some((n: { name?: string }) => n.name?.startsWith(p.id + ' ')),
        p.id,
      ).toBe(true);
    const water = city.materials.find(
      (m: { name: string }) => m.name === 'River Gardens physical water',
    );
    expect(water.emissiveFactor ?? [0, 0, 0]).toEqual([0, 0, 0]);
  });
  it('ships the second licensed adult as a skinned animated asset, not a renamed copy of the hero', () => {
    const npc = glb('city/pedestrian-adult-02.glb');
    expect(npc.skins.length).toBe(1);
    expect(npc.animations.map((a: { name: string }) => a.name).sort()).toEqual([
      'Idle',
      'Run',
      'SitBench',
      'Walk',
    ]);
    expect(
      npc.materials.some((m: { name: string }) => m.name === 'f002_body'),
    ).toBe(true);
    expect(npc.asset.copyright).toContain('Female_Adult_02');
  });
});

it('packages distinct licensed jacket/boots and shorts/trainers silhouettes', () => {
  const a = glb('city/pedestrian-adult-07.glb'),
    b = glb('city/pedestrian-adult-01.glb');
  expect(a.asset.copyright).toContain('Female_Adult_07');
  expect(b.asset.copyright).toContain('Male_Adult_01');
  for (const g of [a, b]) {
    expect(g.skins).toHaveLength(1);
    expect(g.animations.map((a: { name: string }) => a.name).sort()).toEqual([
      'Idle',
      'Run',
      'Sit',
      'SitBench',
      'SitUrban',
      'Walk',
    ]);
  }
  expect(JSON.stringify(a.meshes)).not.toBe(JSON.stringify(b.meshes));
});
