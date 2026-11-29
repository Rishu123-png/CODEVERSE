import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { CityTexturePool, sharedCityTexture } from './cityTextures';

describe('scene-lifetime shared city textures', () => {
  it('shares only eligible identical inputs and survives district eviction', () => {
    const engine = new NullEngine(),
      scene = new Scene(engine);
    try {
      const make = (name: string) => {
        const t = RawTexture.CreateRGBATexture(
          new Uint8Array(16),
          2,
          2,
          scene,
          false,
          false,
        );
        t.name = name;
        return t;
      };
      const core = make('stone original color'),
        pool = new CityTexturePool(scene);
      const a = new AssetContainer(scene),
        b = new AssetContainer(scene);
      const first = make('stone original color'),
        second = make('stone original color');
      first.name = 'Facade (Base Color)';
      first.getInternalTexture()!.label = 'stone original color';
      second.name = 'Other facade (Base Color)';
      second.getInternalTexture()!.label = 'stone original color';
      const am = new PBRMaterial('a', scene),
        bm = new PBRMaterial('b', scene);
      am.albedoTexture = first;
      bm.albedoTexture = second;
      a.materials.push(am);
      a.textures.push(first);
      b.materials.push(bm);
      b.textures.push(second);
      pool.adopt(a);
      pool.adopt(b);
      expect(am.albedoTexture).toBe(core);
      expect(bm.albedoTexture).toBe(core);
      expect(pool.diagnostics().reusedSlots).toBe(2);
      a.dispose();
      expect(bm.albedoTexture).toBe(core);
      expect(core.getInternalTexture()).not.toBeNull();
      expect(b.textures).not.toContain(core);
      expect(sharedCityTexture('body')).toBe(false);
      expect(sharedCityTexture('Glass')).toBe(false);
      expect(sharedCityTexture('original shop sign 2')).toBe(true);
      b.dispose();
      expect(core.getInternalTexture()).not.toBeNull();
    } finally {
      scene.dispose();
      engine.dispose();
    }
  });
  it('verifies byte identity of every eligible atlas across the actual shipped city/LOD chunks', () => {
    const manifest = JSON.parse(
      readFileSync('public/assets/city/world-manifest.json', 'utf8'),
    ) as { url: string; lodUrl: string }[];
    const files = [
      'public/assets/world/city.glb',
      ...manifest.flatMap((c) => ['public' + c.url, 'public' + c.lodUrl]),
    ];
    const hashes = new Map<string, string>();
    let duplicateEntries = 0;
    for (const file of files) {
      const packed = readFileSync(file);
      const b = file.endsWith('.gz') ? gunzipSync(packed) : packed,
        jsonLength = b.readUInt32LE(12);
      const j = JSON.parse(b.subarray(20, 20 + jsonLength).toString());
      const binary = b.subarray(28 + jsonLength);
      for (const image of j.images ?? []) {
        if (!sharedCityTexture(image.name ?? '')) continue;
        const view = j.bufferViews[image.bufferView],
          offset = view?.byteOffset ?? 0;
        const hash = createHash('sha256')
          .update(
            image.uri
              ? readFileSync(path.resolve(path.dirname(file), image.uri))
              : binary.subarray(offset, offset + view.byteLength),
          )
          .digest('hex');
        const previous = hashes.get(image.name);
        if (previous) {
          expect(hash, `${file}: ${image.name}`).toBe(previous);
          duplicateEntries++;
        } else hashes.set(image.name, hash);
      }
    }
    expect(hashes.size).toBeGreaterThan(6);
    expect(duplicateEntries).toBeGreaterThan(50);
  });
});
