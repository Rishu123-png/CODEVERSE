import { afterEach, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/instancedMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { installResourceTrace, traceAssetContainer } from './resourceTrace';
afterEach(() => vi.unstubAllGlobals());
it('distinguishes allocation, re-registration, shared instances and actual disposal without owning resources', () => {
  vi.stubGlobal('window', {});
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const trace = installResourceTrace(scene);
  const originalAdd = scene.addMesh;
  try {
    trace.stage('source');
    const mesh = MeshBuilder.CreateBox('source', {}, scene);
    mesh.material = new StandardMaterial('shared', scene);
    const container = new AssetContainer(scene);
    container.meshes.push(mesh);
    container.materials.push(mesh.material);
    traceAssetContainer(scene, container, '/fixture.glb');
    const instance = mesh.createInstance('instance');
    const clone = mesh.clone('clone')!;
    scene.removeMesh(mesh);
    scene.addMesh(mesh);
    const snap = trace.snapshot('active');
    const meshes = snap.resources.meshes;
    expect(meshes).toHaveLength(3);
    expect(meshes.find((m) => m.name === 'source')?.owner).toBe('/fixture.glb');
    expect(meshes.find((m) => m.name === 'instance')?.sourceOwner).toBe(
      '/fixture.glb',
    );
    expect(new Set(meshes.map((m) => m.material)).size).toBe(1);
    instance.dispose();
    clone.dispose();
    expect(trace.snapshot('retired').totals.meshes.dispose).toBe(2);
    const events = trace.drain() as {
      op: string;
      kind?: string;
      name?: string;
    }[];
    expect(
      events.filter((e) => e.op === 'firstSeen' && e.kind === 'meshes'),
    ).toHaveLength(3);
    expect(trace.drain()).toEqual([]);
    scene.dispose();
    expect(window.__RESOURCE_TRACE__).toBeUndefined();
    expect(scene.addMesh).not.toBe(originalAdd);
    expect(trace.snapshot('shutdown').resources.meshes).toEqual([]);
    expect(trace.snapshot('shutdown').totals.meshes.dispose).toBe(3);
  } finally {
    scene.dispose();
    vi.unstubAllGlobals();
    engine.dispose();
  }
});
it('does nothing to an untraced scene when tagging parsed containers', () => {
  traceAssetContainer({} as Scene, {} as AssetContainer, '/unused.glb');
});
