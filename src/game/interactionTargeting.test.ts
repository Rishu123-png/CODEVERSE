import { afterEach, expect, it, vi } from 'vitest';
import { InteractionRegistry, type Interaction } from './interactions';
import { selectRayTarget } from './targeting';
import { clearInteractionRay } from './interactionSight';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { residentIdentity } from './residentMind';
import { populationPlans } from './population';
import {
  PLAYER_IDENTITY_KEY,
  readPlayerIdentity,
  savePlayerIdentity,
} from './playerIdentity';
afterEach(() => vi.unstubAllGlobals());
const action = (
  id: string,
  overrides: Partial<Interaction> = {},
): Interaction => ({
  id,
  kind: 'object',
  position: { x: 0, z: 2 },
  radius: 3,
  priority: 1,
  label: id,
  perform: vi.fn(),
  ...overrides,
});
it('uses one live registry for modes, eligibility, range, duplicate IDs and stale dispatch', () => {
  const registry = new InteractionRegistry();
  let driving = false,
    retired = false,
    wall = false;
  const enter = action('vehicle-1', {
    kind: 'vehicle',
    eligible: () => !retired,
    perform: () => {
      driving = true;
    },
  });
  registry.register(() => [
    enter,
    enter,
    action('exit-vehicle', { mode: 'vehicle' }),
    action('far', { position: { x: 0, z: 20 } }),
  ]);
  const context = () => ({
    mode: driving ? ('vehicle' as const) : ('on-foot' as const),
    visible: () => !wall,
  });
  expect(
    registry.available({ x: 0, z: 0 }, undefined, context()).map((t) => t.id),
  ).toEqual(['vehicle-1']);
  expect(
    registry.trigger('vehicle-1', { x: 0, z: 0 }, undefined, context()),
  ).toBe(true);
  expect(
    registry.available({ x: 0, z: 0 }, undefined, context()).map((t) => t.id),
  ).toEqual(['exit-vehicle']);
  expect(
    registry.trigger('vehicle-1', { x: 0, z: 0 }, undefined, context()),
  ).toBe(false);
  driving = false;
  wall = true;
  expect(
    registry.trigger('vehicle-1', { x: 0, z: 0 }, undefined, context()),
  ).toBe(false);
  wall = false;
  retired = true;
  expect(
    registry.trigger('vehicle-1', { x: 0, z: 0 }, undefined, context()),
  ).toBe(false);
});
it('aims by camera ray, then priority/distance/ID without selecting disabled or behind-camera targets', () => {
  const ray = {
    origin: { x: 0, y: 1, z: -5 },
    direction: { x: 0, y: 0, z: 1 },
  };
  const anchor = (i: Interaction) => ({ ...i.position, y: 1 });
  const aligned = action('npc', { kind: 'resident' });
  const choices = [
    action('side', { position: { x: 2, z: 2 }, priority: 9 }),
    action('behind', { position: { x: 0, z: -10 } }),
    action('disabled', { disabled: 'Unavailable', priority: 100 }),
    aligned,
  ];
  expect(selectRayTarget(choices, ray, anchor)?.id).toBe('npc');
  expect(
    selectRayTarget([aligned, action('door', { priority: 2 })], ray, anchor)
      ?.id,
  ).toBe('door');
  expect(
    selectRayTarget(
      choices,
      { ...ray, direction: { x: 0, y: 0, z: 0 } },
      anchor,
    ),
  ).toBeUndefined();
});
it('real Babylon ray occlusion blocks walls and releases disposed/disabled occluders', () => {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    const wall = MeshBuilder.CreateBox(
      'wall',
      { width: 3, height: 3, depth: 0.3 },
      scene,
    );
    wall.position.set(0, 1.5, 2);
    wall.computeWorldMatrix(true);
    const from = new Vector3(0, 1.5, 0),
      to = new Vector3(0, 1.5, 4);
    expect(clearInteractionRay(scene, from, to)).toBe(false);
    wall.setEnabled(false);
    expect(clearInteractionRay(scene, from, to)).toBe(true);
    wall.setEnabled(true);
    wall.dispose();
    expect(clearInteractionRay(scene, from, to)).toBe(true);
  } finally {
    scene.dispose();
    engine.dispose();
  }
});
it('gives all plan/transit NPCs unique deterministic identities across independent reconstruction', () => {
  const ids = [
    ...new Set([
      ...populationPlans().map((p) => p.id),
      ...Array.from({ length: 16 }, (_, i) => i),
      ...Array.from({ length: 100 }, (_, i) => 1000 + i),
    ]),
  ];
  const initial = ids.map((id) => residentIdentity(id, 'park'));
  expect(
    initial.every((i) => Object.isFrozen(i) && Object.isFrozen(i.personality)),
  ).toBe(true);
  expect(new Set(initial.map((i) => i.name)).size).toBe(ids.length);
  expect(new Set(initial.map((i) => i.entityId)).size).toBe(ids.length);
  expect(
    new Set(
      Array.from({ length: 5000 }, (_, i) => residentIdentity(i, 'park').name),
    ).size,
  ).toBe(5000);
  for (const id of ids)
    expect(residentIdentity(id, 'park')).toEqual(residentIdentity(id, 'park'));
  // A renderer lease can be retired and recreated; no map/mesh/random state
  // participates in identity, so a fresh object is the same logical resident.
  expect(residentIdentity(1001, 'park')).toEqual(initial[ids.indexOf(1001)]);
  expect(residentIdentity(12, 'shop').name).toBe(
    residentIdentity(12, 'park').name,
  );
  expect(residentIdentity(12, 'shop').profession).toBe(
    residentIdentity(12, 'park').profession,
  );
  expect(residentIdentity(12, 'shop').entityId).not.toBe('player:local');
});
it('persists player identity independently of wardrobe and refuses injected entity IDs/corrupt storage', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
  });
  data.set('codeverse:character:v1', '{"outfit":"female-default","cap":true}');
  expect(savePlayerIdentity('  Test Explorer  ')).toBe(true);
  expect(readPlayerIdentity()).toEqual({
    version: 1,
    entityId: 'player:local',
    name: 'Test Explorer',
  });
  expect(data.get('codeverse:character:v1')).toBe(
    '{"outfit":"female-default","cap":true}',
  );
  data.set(
    PLAYER_IDENTITY_KEY,
    '{"version":1,"entityId":"npc:world-v1:0","name":"\\u0000Guest"}',
  );
  expect(readPlayerIdentity().entityId).toBe('player:local');
  expect(readPlayerIdentity().name).toBe('Guest');
  data.set(PLAYER_IDENTITY_KEY, 'broken');
  expect(readPlayerIdentity().name).toBe('Explorer');
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw Error('blocked');
    },
    setItem: () => {
      throw Error('blocked');
    },
  });
  expect(savePlayerIdentity('Guest')).toBe(false);
  expect(readPlayerIdentity().name).toBe('Explorer');
});
