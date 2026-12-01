import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { retireRemovedMeshReferences } from './meshReferences';

it('releases retired capture/caster references without disposing surviving borrowers or shared resources', async () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  const source = MeshBuilder.CreateBox('source', {}, scene);
  source.material = new StandardMaterial('shared', scene);
  const survivor = source.clone('survivor')!;
  const references = new Set([source, survivor]);
  const capture = [source, survivor];
  const before = scene.onMeshRemovedObservable.observers.length;
  const retire = retireRemovedMeshReferences(scene, references, () => [
    capture,
  ]);
  try {
    for (let i = 0; i < 20; i++) {
      const mesh = source.clone('temporary')!;
      references.add(mesh);
      capture.push(mesh, mesh);
      mesh.dispose();
      expect(references.size).toBe(2);
      expect(capture).toEqual([source, survivor]);
      expect(scene.meshes).toHaveLength(2);
      expect(scene.materials).toContain(source.material);
      expect(survivor.material).toBe(source.material);
      expect(survivor.isDisposed()).toBe(false);
    }
    // A container removes resources before a later re-registration. Reference
    // retirement must not dispose the still-valid cached/source object itself.
    scene.removeMesh(source);
    expect(source.isDisposed()).toBe(false);
    expect(references.has(source)).toBe(false);
    expect(capture).toEqual([survivor]);
    scene.addMesh(source);
    retire();
    retire();
    expect(references.size).toBe(0);
    // Babylon defers physical observer-array removal to avoid mutation in notify.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(scene.onMeshRemovedObservable.observers.length).toBe(before);
    expect(survivor.isDisposed()).toBe(false);
  } finally {
    retire();
    scene.dispose();
    engine.dispose();
  }
});
