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
