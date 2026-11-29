import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import { inspectVehicle } from './inspect-vehicle.mjs';

function fixture(overrides = {}) {
  return {
    asset: { version: '2.0', copyright: 'Test fixture only' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Body', mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ count: 9, min: [-1, 0, -2], max: [1, 1, 2] }],
    ...overrides,
  };
}
function glb(json) {
  const data = Buffer.from(
    JSON.stringify(json).padEnd(
      Math.ceil(JSON.stringify(json).length / 4) * 4,
      ' ',
    ),
  );
  const result = Buffer.alloc(20 + data.length);
  result.write('glTF');
  result.writeUInt32LE(2, 4);
  result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(data.length, 12);
  result.writeUInt32LE(0x4e4f534a, 16);
  data.copy(result, 20);
  return result;
}
test('GLB reports file identity and geometry without approving quality or legality', () => {
  const result = inspectVehicle(glb(fixture()));
  assert.equal(result.uniqueMeshTriangles, 3);
  assert.equal(result.defaultSceneTriangles, 3);
  assert.equal(result.sha256.length, 64);
  assert.equal(result.observations.namedWheelsWithGeometry, 0);
  assert.match(result.approval.interiorGeometry, /manual inspection/);
  assert.match(result.approval.legal, /required/);
});
test('four named wheels need geometry in the active scene, not just promising names', () => {
  const result = inspectVehicle(
    glb(
      fixture({
        scenes: [{ nodes: [0, 1, 2, 3, 4] }],
        nodes: [
          { name: 'Body', mesh: 0 },
          { name: 'Wheel_FL', children: [5] },
          { name: 'Wheel_FR', mesh: 0 },
          { name: 'Wheel_RL' },
          { name: 'Wheel_RR', mesh: 0 },
          { name: 'Tyre', mesh: 0 },
          { name: 'Steering_Wheel', mesh: 0 },
        ],
      }),
    ),
  );
  assert.equal(result.wheelNodes.length, 4);
  assert.equal(result.observations.namedWheelsWithGeometry, 3);
  assert.equal(result.observations.namedSteeringWithGeometry, false);
  assert.equal(result.defaultSceneTriangles, 12);
});
test('counts indexed meshes and distinguishes instances from unique geometry', () => {
  const result = inspectVehicle(
    glb(
      fixture({
        scenes: [{ nodes: [0, 1] }],
        nodes: [{ mesh: 0 }, { mesh: 0 }],
        meshes: [{ primitives: [{ indices: 1, attributes: { POSITION: 0 } }] }],
        accessors: [{ count: 100 }, { count: 12 }],
      }),
    ),
  );
  assert.equal(result.uniqueMeshTriangles, 4);
  assert.equal(result.defaultSceneTriangles, 8);
});
test('plain glTF lists unresolved resources without pretending to inspect them', () => {
  const result = inspectVehicle(
    Buffer.from(
      JSON.stringify(
        fixture({
          buffers: [{ uri: 'car.bin', byteLength: 100 }],
          images: [{ uri: 'paint.png' }],
          extensionsUsed: ['MSFT_lod'],
        }),
      ),
    ),
  );
  assert.deepEqual(result.externalResources, ['car.bin', 'paint.png']);
  assert.equal(result.images[0].dimensions, null);
  assert.equal(result.lodEvidence.extension, true);
  assert.equal(result.approval.lodsUsable, 'not inferred from names');
});
test('malformed and cyclic inputs fail rather than returning reassuring evidence', () => {
  const damaged = glb(fixture());
  damaged.writeUInt32LE(12, 8);
  assert.throws(() => inspectVehicle(damaged), /declared length/);
  assert.throws(
    () => inspectVehicle(glb(fixture({ nodes: [{ children: [0] }] }))),
    /Cyclic/,
  );
  assert.throws(
    () => inspectVehicle(glb(fixture({ nodes: [] }))),
    /Missing node/,
  );
});
