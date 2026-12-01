import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Meshes/instancedMesh';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { createTrafficInfrastructure } from './trafficInfrastructure';
import { JUNCTIONS } from './traffic';

it('bounds signal-lens working sets, shares geometry/materials and retires every admitted instance', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  const traffic = createTrafficInfrastructure(scene);
  try {
    expect(scene.meshes).toHaveLength(4);
    expect(scene.materials).toHaveLength(4);
    expect(scene.geometries).toHaveLength(4);
    const sharedTextures = [...scene.textures]; // PBR's scene-owned BRDF LUT.
    const sample = () => ({
      meshes: scene.meshes.length,
      geometries: scene.geometries.length,
      materials: scene.materials.length,
      textures: scene.textures.length,
    });
    const returns: ReturnType<typeof sample>[] = [];
    for (let lap = 0; lap < 5; lap++) {
      for (const j of JUNCTIONS) traffic.update(0.55, lap * 100, j);
      traffic.update(0.55, lap * 100, { x: 31, z: 43 });
      returns.push(sample());
      expect(scene.geometries).toHaveLength(4);
      expect(scene.materials).toHaveLength(4);
      expect(scene.meshes.length).toBeLessThanOrEqual(
        4 + JUNCTIONS.length * 24,
      );
      traffic.update(0.55, lap * 100, { x: 10000, z: 10000 });
      expect(scene.meshes).toHaveLength(4);
      expect(scene.textures).toEqual(sharedTextures);
    }
    for (const result of returns.slice(1)) expect(result).toEqual(returns[0]);
    traffic.dispose();
    expect(scene.meshes).toHaveLength(0);
    expect(scene.materials).toHaveLength(0);
    expect(scene.geometries).toHaveLength(0);
  } finally {
    traffic.dispose();
    scene.dispose();
    engine.dispose();
  }
});

it('bone-matrix textures belong to individual rigs and retire without disposing the source rig', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  // Exercise the CPU resource ownership branch under simulated texture caps;
  // NullEngine is not a GPU rendering or performance assertion.
  engine.getCaps().textureFloat = true;
  engine.getCaps().maxVertexTextureImageUnits = 16;
  try {
    const source = new Skeleton('source', 'source', scene);
    new Bone('root', source, null, Matrix.Identity());
    source.prepare();
    expect(source.isUsingTextureForMatrices).toBe(true);
    const sourceTexture = source.getTransformMatrixTexture(null!);
    expect(sourceTexture).toBeTruthy();
    const baseline = scene.textures.length;
    for (let i = 0; i < 20; i++) {
      const copy = source.clone('actor', 'actor');
      const texture = copy.getTransformMatrixTexture(null!);
      expect(texture).toBeTruthy();
      expect(texture).not.toBe(sourceTexture);
      expect(scene.textures).toHaveLength(baseline + 1);
      copy.dispose();
      expect(scene.textures).toHaveLength(baseline);
      expect(sourceTexture!.getInternalTexture()).not.toBeNull();
    }
    source.dispose();
    expect(scene.textures).toHaveLength(0);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('admits a crossed signal boundary immediately regardless of half-second poll phase', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  const traffic = createTrafficInfrastructure(scene);
  try {
    traffic.update(0.55, 0, { x: 30.616, z: 39 }); // 101m from junction 29,140
    expect(
      scene.meshes.filter((m) => /^(lit|unlit) junction-29-140$/.test(m.name)),
    ).toHaveLength(0);
    traffic.update(0.05, 0.05, { x: 30.616, z: 41.218 }); // same return-2 endpoint as baseline
    expect(
      scene.meshes.filter((m) => /^(lit|unlit) junction-29-140$/.test(m.name)),
    ).toHaveLength(24);
    traffic.update(0.05, 0.1, { x: 30.616, z: -6 }); // >145m: retire all 24 promptly
    expect(
      scene.meshes.filter((m) => /^(lit|unlit) junction-29-140$/.test(m.name)),
    ).toHaveLength(0);
  } finally {
    traffic.dispose();
    scene.dispose();
    engine.dispose();
  }
});
