import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { createCoastalLandscape } from './coastalLandscape';
it('keeps detailed coastal context at five bounded meshes with owned texture/material cleanup through twenty cycles', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    // Babylon's shared environment BRDF texture is scene-owned, not coastal-owned.
    new PBRMaterial('warm shared BRDF', scene).dispose();
    for (let i = 0; i < 20; i++) {
      const before = {
        meshes: scene.meshes.length,
        materials: scene.materials.length,
        textures: scene.textures.length,
      };
      const coast = createCoastalLandscape(scene);
      expect(scene.meshes.length - before.meshes).toBe(5);
      expect(scene.textures.length - before.textures).toBe(2);
      const land = scene.getMeshByName('shared geography / coastal margin')!;
      expect(land.isPickable).toBe(false);
      expect(land.getTotalVertices()).toBe(25344);
      const terrain = land.material as PBRMaterial;
      expect(terrain.albedoTexture!.wrapU).toBe(1);
      expect(terrain.albedoTexture!.wrapV).toBe(1);
      const planting = scene.getMeshByName(
        'shared geography / batched coastal planting',
      )!;
      expect(
        planting.getVerticesData('normal')!.some((n) => Math.abs(n) > 0.5),
      ).toBe(true);
      const normal = land.getVerticesData('normal')!;
      expect(normal.filter((_, i) => i % 3 === 1).every((y) => y > 0)).toBe(
        true,
      );
      const positions = land.getVerticesData('position')!;
      expect(positions.every(Number.isFinite)).toBe(true);
      coast.update(500);
      coast.dispose();
      expect(scene.meshes).toHaveLength(before.meshes);
      expect(scene.materials).toHaveLength(before.materials);
      expect(scene.textures).toHaveLength(before.textures);
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('replaces only the occluding legacy backdrop and restores prior visibility on retirement', () => {
  const e = new NullEngine(),
    s = new Scene(e),
    legacy = new Mesh('city distant landform', s),
    substrate = new Mesh('city continuous landscape substrate', s);
  try {
    const coast = createCoastalLandscape(s);
    expect(legacy.isEnabled()).toBe(false);
    expect(substrate.isEnabled()).toBe(true);
    coast.dispose();
    expect(legacy.isEnabled()).toBe(true);
    legacy.setEnabled(false);
    const again = createCoastalLandscape(s);
    again.dispose();
    expect(legacy.isEnabled()).toBe(false);
  } finally {
    s.dispose();
    e.dispose();
  }
});
