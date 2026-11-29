import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { instantiatePedestrianAsset } from './cityLife';

it('clones visible independent skinned adults before the original hero is parented', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const asset = new AssetContainer(scene),
      root = new TransformNode('asset-root', scene),
      mesh = CreateBox('body', {}, scene),
      skeleton = new Skeleton('adult', 'adult', scene);
    new Bone('Foot', skeleton);
    mesh.skeleton = skeleton;
    mesh.parent = root;
    asset.transformNodes.push(root);
    asset.meshes.push(mesh);
    asset.skeletons.push(skeleton);
    asset.populateRootNodes();
    const a = instantiatePedestrianAsset(asset, 1),
      b = instantiatePedestrianAsset(asset, 3);
    const visible = (copy: typeof a) =>
      copy.rootNodes
        .flatMap((n) => (n as TransformNode).getChildMeshes())
        .filter((m) => m.skeleton);
    expect(visible(a)).toHaveLength(1);
    expect(visible(b)).toHaveLength(1);
    expect(visible(a)[0].skeleton).not.toBe(skeleton);
    expect(visible(a)[0].skeleton).not.toBe(visible(b)[0].skeleton);
    root.parent = new TransformNode('player-controller', scene);
    expect(() => instantiatePedestrianAsset(asset, 5)).toThrow('parentless');
    expect(visible(a)).toHaveLength(1);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('keeps independent rigs on source-owned textures through 60 spawn/retire cycles', async () => {
  const { PBRMaterial } =
    await import('@babylonjs/core/Materials/PBR/pbrMaterial');
  const { RawTexture } =
    await import('@babylonjs/core/Materials/Textures/rawTexture');
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const asset = new AssetContainer(scene),
      root = new TransformNode('source', scene),
      mesh = CreateBox('textured-body', {}, scene),
      skeleton = new Skeleton('rig', 'rig', scene);
    new Bone('Hip', skeleton);
    mesh.skeleton = skeleton;
    mesh.parent = root;
    const material = new PBRMaterial('original outfit', scene),
      texture = RawTexture.CreateRGBATexture(
        new Uint8Array(16),
        2,
        2,
        scene,
        false,
        false,
      );
    material.albedoTexture = texture;
    mesh.material = material;
    asset.transformNodes.push(root);
    asset.meshes.push(mesh);
    asset.skeletons.push(skeleton);
    asset.materials.push(material);
    asset.textures.push(texture);
    asset.populateRootNodes();
    const baseline = {
      textures: scene.textures.length,
      materials: scene.materials.length,
      skeletons: scene.skeletons.length,
    };
    for (let i = 0; i < 60; i++) {
      const copy = instantiatePedestrianAsset(asset, i);
      const child = (copy.rootNodes[0] as TransformNode).getChildMeshes()[0];
      expect(child.skeleton).not.toBe(skeleton);
      expect(child.material).toBe(material);
      copy.dispose();
      expect(scene.textures.length).toBe(baseline.textures);
      expect(scene.materials.length).toBe(baseline.materials);
      expect(scene.skeletons.length).toBe(baseline.skeletons);
      expect(texture.getInternalTexture()).not.toBeNull();
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
