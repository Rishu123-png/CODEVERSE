import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { URL } from 'node:url';
import { inspectVehicle } from './inspect-vehicle.mjs';

const inventory = JSON.parse(
  await fs.readFile(
    new URL('./asset-candidates.json', import.meta.url),
    'utf8',
  ),
);

test('inventory separates index leads, page evidence, measured files and adoption', () => {
  assert.equal(inventory.schemaVersion, 1);
  assert.deepEqual(
    inventory.indexReview.chunksRead,
    Array.from({ length: 18 }, (_, i) => i),
  );
  assert.equal(inventory.coverage.length, 8);
  const ids = inventory.candidates.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of inventory.candidates) {
    assert.ok(
      c.originalName && c.author && c.sourcePage.startsWith('https://'),
    );
    assert.ok(['P0', 'P1', 'P2', 'P3'].includes(c.priority));
    assert.ok(c.requiredWork.length > 0);
    assert.equal(
      c.runtimeImported,
      false,
      'This is an inspection inventory, not runtime approval',
    );
    assert.equal(c.visualAcceptance, 'pending owner gameplay');
    if (c.verification === 'file-inspected') {
      assert.ok(c.licence.fileNoticeVerified && c.licence.copyright);
      assert.match(c.measured.sha256, /^[0-9a-f]{64}$/);
      assert.ok(c.measured.bytes > 0 && c.measured.triangles > 0);
      assert.equal(c.measured.validation.errors, 0);
      assert.match(c.acquisition.commit, /^[0-9a-f]{40}$/);
      assert.match(c.acquisition.gitBlob, /^[0-9a-f]{40}$/);
      assert.equal(
        c.acquisition.modificationsByCodeverse,
        'none; inspection only',
      );
    } else {
      assert.equal(c.verification, 'page-reviewed');
      assert.equal(
        c.measured,
        null,
        'Never copy advertised figures into measured facts',
      );
      assert.equal(c.licence.fileNoticeVerified, false);
    }
  }
});

test('the selected four are the updated reference categories, not a stretch limo or batch fleet', () => {
  assert.deepEqual(
    inventory.candidates.filter((c) => c.priority === 'P0').map((c) => c.id),
    ['hot-hatchback', 'luxury-limousine', 'luxury-suv', 'mid-engine-supercar'],
  );
  assert.equal(
    inventory.candidates.find((c) => c.id === 'luxury-limousine').advertised
      .dimensionsW_D_H_m[1],
    5.49,
  );
  assert.equal(
    inventory.candidates.filter((c) => c.verification === 'file-inspected')
      .length,
    2,
  );
});

test('offline inspector exposes first-scene fallback, real hierarchy, skins and animation targets', () => {
  const input = {
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Actor', children: [1] }, { name: 'Hips' }],
    skins: [{ joints: [1], skeleton: 1 }],
    animations: [
      {
        name: 'Idle',
        samplers: [{ input: 0, output: 1 }],
        channels: [{ sampler: 0, target: { node: 1, path: 'rotation' } }],
      },
    ],
    accessors: [{ min: [0], max: [3.2] }],
  };
  const result = inspectVehicle(Buffer.from(JSON.stringify(input)));
  assert.equal(result.sceneSelection.declaredDefaultScene, null);
  assert.equal(result.sceneSelection.inspectedScene, 0);
  assert.equal(result.sceneSelection.fallbackToFirstScene, true);
  assert.deepEqual(result.nodeHierarchy[0].children, [1]);
  assert.deepEqual(result.skins[0].jointNames, ['Hips']);
  assert.equal(result.animations[0].targets[0].path, 'rotation');
  assert.deepEqual(result.animations[0].samplerInputRanges[0].max, [3.2]);
});

test('wheel naming variants are evidence hints without counting a spare as a rolling wheel', () => {
  const result = inspectVehicle(
    Buffer.from(
      JSON.stringify({
        asset: { version: '2.0' },
        scenes: [{ nodes: [0, 1, 2] }],
        nodes: [
          { name: 'Wheel_Front_Left' },
          { name: 'Wheel_Rear_Right' },
          { name: 'Spare_Wheel' },
        ],
      }),
    ),
  );
  assert.equal(result.wheelNodes.length, 2);
  assert.equal(result.observations.namedWheelsWithGeometry, 0);
  assert.match(result.approval.wheelPivotAndAxes, /required/);
});
