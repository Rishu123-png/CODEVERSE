import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { styleCityMaterial, createFrontageArt } from './cityArt';
it('styles loaded glass and interiors once without allocating duplicate materials', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const glass = new PBRMaterial('deep blue grey vision glass', scene);
    glass.alpha = 0.4;
    const wall = new PBRMaterial('recessed interior wall tone 0', scene);
    const skin = new PBRMaterial('f007_head', scene);
    skin.roughness = 0.55;
    const before = scene.materials.length;
    styleCityMaterial(glass);
    styleCityMaterial(wall);
    const color = wall.albedoColor.clone();
    styleCityMaterial(glass);
    styleCityMaterial(wall);
    styleCityMaterial(skin);
    expect(glass.alpha).toBe(0.23);
    expect(glass.metallic).toBe(0);
    expect(glass.useRadianceOverAlpha).toBe(true);
    expect(wall.albedoColor.equals(color)).toBe(true);
    expect(skin.roughness).toBe(0.55);
    expect(scene.materials.length).toBe(before);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
it('batches the bounded existing-frontage detail and releases its owned resources', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const before = {
      materials: scene.materials.length,
      meshes: scene.meshes.length,
    };
    const art = createFrontageArt(scene);
    expect(art.meshes.length).toBe(5);
    expect(art.meshes.every((m) => !m.isPickable)).toBe(true);
    art.dispose();
    expect(scene.materials.length).toBe(before.materials);
    expect(scene.meshes.length).toBe(before.meshes);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
