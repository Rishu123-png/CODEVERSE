import { expect, it } from 'vitest';
import '@babylonjs/core/Meshes/instancedMesh';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { copyCharacter, setCharacterHeadVisible } from './characterSystem';
it('keeps source parenting and materials intact through 60 home/player copies', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const asset = new AssetContainer(scene),
      root = new TransformNode('avatar', scene),
      body = CreateBox('body', {}, scene),
      sk = new Skeleton('rig', 'rig', scene),
      mat = new PBRMaterial('skin', scene),
      controller = new TransformNode('physical controller', scene);
    new Bone('head', sk);
    body.parent = root;
    body.skeleton = sk;
    body.material = mat;
    asset.transformNodes.push(root);
    asset.meshes.push(body);
    asset.skeletons.push(sk);
    asset.materials.push(mat);
    asset.animationGroups.push(new AnimationGroup('Idle', scene));
    asset.populateRootNodes();
    root.parent = controller;
    root.setEnabled(false);
    const before = {
      materials: scene.materials.length,
      skeletons: scene.skeletons.length,
      groups: scene.animationGroups.length,
    };
    for (let i = 0; i < 60; i++) {
      const copy = copyCharacter(asset, 'home-avatar');
      expect(root.parent).toBe(controller);
      expect(root.isEnabled()).toBe(false);
      expect(copy.meshes[0].isEnabled()).toBe(true);
      expect(copy.meshes[0].material).toBe(mat);
      expect(copy.meshes[0].skeleton).not.toBe(sk);
      expect(copy.animationGroups[0].name).toBe('Idle');
      copy.dispose();
      expect({
        materials: scene.materials.length,
        skeletons: scene.skeletons.length,
        groups: scene.animationGroups.length,
      }).toEqual(before);
    }
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('restores the world camera and exact light state across home cycles', async () => {
  const { ArcRotateCamera, DirectionalLight, Vector3 } =
    await import('./babylon');
  const { createCharacterHome, HOME_LAYER } = await import('./characterHome');
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const worldCamera = new ArcRotateCamera(
      'world camera',
      0,
      1,
      4,
      Vector3.Zero(),
      scene,
    );
    const enabled = new DirectionalLight(
      'world sun',
      new Vector3(0, -1, 0),
      scene,
    );
    const disabled = new DirectionalLight(
      'disabled fill',
      new Vector3(0, -1, 0),
      scene,
    );
    disabled.setEnabled(false);
    enabled.excludeWithLayerMask = 4;
    const before = {
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      cameras: scene.cameras.length,
      lights: scene.lights.length,
    };
    const home = createCharacterHome(scene, {} as HTMLCanvasElement);
    for (let i = 0; i < 12; i++) {
      home.open();
      home.open();
      expect(scene.activeCamera).toBe(home.camera);
      expect(enabled.isEnabled()).toBe(false);
      expect(enabled.excludeWithLayerMask & HOME_LAYER).toBe(HOME_LAYER);
      home.close();
      home.close();
      expect(scene.activeCamera).toBe(worldCamera);
      expect(enabled.isEnabled()).toBe(true);
      expect(disabled.isEnabled()).toBe(false);
      expect(enabled.excludeWithLayerMask).toBe(4);
    }
    home.dispose();
    expect({
      meshes: scene.meshes.length,
      materials: scene.materials.length,
      cameras: scene.cameras.length,
      lights: scene.lights.length,
    }).toEqual(before);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});

it('hides rigid instances without hiding their shared source or body', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const source = CreateBox('source cap', {}, scene);
    const cap = source.createInstance('player-cap:board');
    const body = CreateBox('player-avatar:body', {}, scene);
    const head = CreateBox('player-avatar:head', {}, scene);
    head.material = new PBRMaterial('f007_head', scene);
    setCharacterHeadVisible([cap, body, head], false);
    expect(cap.isVisible).toBe(false);
    expect(head.isVisible).toBe(false);
    expect(body.isVisible).toBe(true);
    expect(source.isVisible).toBe(true);
    setCharacterHeadVisible([cap, body, head], true);
    expect(cap.isVisible).toBe(true);
    expect(head.isVisible).toBe(true);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
