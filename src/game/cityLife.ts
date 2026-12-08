import { gameBridge } from './gameBridge';
import type { CanopyVolume } from './cameraClearance';
import { loadingStage } from '../graphics/loadingProgress';
import { loadStreamedAsset } from './streamedAsset';
import {
  residentState,
  residentIdentity,
  ResidentConversations,
  type ResidentState,
} from './residentMind';
import { clearWalkSegment } from './sidewalks';
import { attachPhoneActivity } from './npcActivities';
import {
  laneCircuit,
  EXTENSION_TRAFFIC,
  EXTENSION_TRAFFIC_START,
  VEHICLE_SPAWNS,
  trafficInput,
  crossingAllowed,
  type TrafficAgent,
} from './traffic';
import {
  populationPlans,
  residentActive,
  residentDwell,
  populationBudget,
  simulationTier,
  populationCapacity,
  vehicleRenderWanted,
  type PopulationPlan,
} from './population';
import { VEHICLE_SPECS } from './vehicleSpecs';
import { VEHICLE_PROFILES } from './vehicleProfiles';
import { dampSpring } from './stableCamera';
import { SeatReservations, CITY_SEATS } from './interactions';
import { carsOverlap, circleHitsCar } from './vehicleCollision';
import { MARKET_WALK_ROUTE, roadDistance } from './cityLayout';
import { COMMUTER_TRIP, CommuterJourney, commuterRoute } from './commuter';
import { driverSeat } from './vehicleSeat';
import * as B from './babylon';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { groundHeight, moveWithCollision } from './movement';
import {
  safeExit,
  stepCar,
  stepWalker,
  type CarState,
  type Walker,
} from './citySimulation';
import type { Position2 } from './movement';

/** Babylon only clones parentless container roots; fail before creating empty actors. */
export function instantiatePedestrianAsset(
  asset: AssetContainer,
  index: number,
) {
  if (asset.rootNodes.some((n) => n.parent !== null))
    throw new Error('Pedestrian asset roots must be parentless before cloning');
  return asset.instantiateModelsToScene(
    (n) => `pedestrian-${index}-${n}`,
    // Immutable source outfits/textures are shared. Rigs and animation groups
    // are still independent. PBR material cloning also clones texture wrappers,
    // which otherwise accumulate each time a streamed resident is retired.
    false,
    {
      doNotInstantiate: false,
    },
  );
}

/** Initial integrated population/driving foundation. Appearance diversity is not complete. */
export async function createCityLife(
  scene: B.Scene,
  hero: AssetContainer,
  shadow: B.ShadowGenerator,
  signal: AbortSignal,
  seatClaims = new SeatReservations(),
) {
  const sources: AssetContainer[] = [];
  const releaseSources = () => sources.splice(0).forEach((a) => a.dispose());
  signal.addEventListener('abort', releaseSources, { once: true });
  const load = async (url: string, _scene: B.Scene, _signal: AbortSignal) => {
    const asset = await loadStreamedAsset(url, _scene, _signal);
    sources.push(asset);
    loadingStage('Resident and vehicle bundles', sources.length, 11);
    return asset;
  };
  try {
    const carAsset = await load('/assets/city/concept-car.glb', scene, signal);
    const suvAsset = await load('/assets/city/touring-suv.glb', scene, signal);
    const hatchAsset = await load(
      '/assets/city/metro-hatch.glb',
      scene,
      signal,
    );
    const pedestrianAsset = await load(
      '/assets/city/pedestrian-adult-02.glb',
      scene,
      signal,
    );
    const adult04 = await load(
      '/assets/city/pedestrian-adult-04.glb',
      scene,
      signal,
    );
    const adult08 = await load(
      '/assets/city/pedestrian-adult-08.glb',
      scene,
      signal,
    );
    const jacketResident = await load(
      '/assets/city/pedestrian-adult-07.glb',
      scene,
      signal,
    );
    const casualResident = await load(
      '/assets/city/pedestrian-adult-01.glb',
      scene,
      signal,
    );
    const libraryResidents: AssetContainer[] = [];
    const optionalResidentNames = new Map<AssetContainer, string>();
    const unavailableOptionalResidents: string[] = [];
    for (const name of [
      'older-man-in-overcoat',
      'grandmother-in-knitted-shawl',
      'retired-gardener',
    ]) {
      try {
        const asset = await load(
          '/assets/library/' + name + '.glb',
          scene,
          signal,
        );
        const names = asset.skeletons[0]?.bones.map((b) => b.name) ?? [];
        if (
          asset.skeletons.length !== 1 ||
          names.length !== 17 ||
          !names.includes('Hand_R') ||
          !['Idle', 'Walk', 'Run'].every((n) =>
            asset.animationGroups.some((g) => g.name === n),
          )
        ) {
          sources.splice(sources.indexOf(asset), 1);
          asset.dispose();
          throw Error('Incompatible optional rig: ' + name);
        }
        libraryResidents.push(asset);
        optionalResidentNames.set(asset, name.replaceAll('-', ' '));
      } catch (error) {
        if (signal.aborted || scene.isDisposed) throw error;
        unavailableOptionalResidents.push(name);
        console.warn(
          'Optional resident unavailable; using the existing compatible outfit pool',
          name,
          error,
        );
        loadingStage('Continuing with compatible resident outfits');
      }
    }

    const residentAssets = [
      pedestrianAsset,
      adult04,
      adult08,
      jacketResident,
      casualResident,
      ...libraryResidents,
    ];
    // Preserve the existing neutral body tint, once on the source rather than
    // mutating each actor's material after admission. Outfits are immutable below.
    for (const source of [hero, ...residentAssets])
      for (const m of source.materials)
        if (m instanceof B.PBRMaterial && m.name.includes('body'))
          m.albedoColor = B.Color3.FromHexString('#ffffff');
    for (const m of [
      ...carAsset.materials,
      ...suvAsset.materials,
      ...hatchAsset.materials,
    ])
      if (m instanceof B.PBRMaterial && m.alpha < 1) {
        m.indexOfRefraction = 1.5;
        m.useRadianceOverAlpha = true;
        m.useSpecularOverAlpha = true;
      }
    if (signal.aborted) {
      carAsset.dispose();
      pedestrianAsset.dispose();
      throw new DOMException('Cancelled', 'AbortError');
    }
    const scratchQuatA = new B.Quaternion();
    const scratchQuatB = new B.Quaternion();
    const scratchWheelBase = new B.Quaternion();
    const axisX = new B.Vector3(1, 0, 0);
    const axisY = new B.Vector3(0, 1, 0);
    const axisZ = new B.Vector3(0, 0, 1);

    const headlightMat = new B.StandardMaterial('car-headlight-on', scene);
    headlightMat.diffuseColor = B.Color3.FromHexString('#eef7ff');
    headlightMat.emissiveColor = B.Color3.FromHexString('#dff2ff');
    headlightMat.disableLighting = true;

    const brakelightMat = new B.StandardMaterial('car-brakelight', scene);
    brakelightMat.diffuseColor = B.Color3.FromHexString('#ff4d66');
    brakelightMat.emissiveColor = B.Color3.FromHexString('#ff1e3c');
    brakelightMat.disableLighting = true;

    const underglowMat = new B.StandardMaterial('car-neon-underglow', scene);
    underglowMat.diffuseColor = B.Color3.FromHexString('#00f0ff');
    underglowMat.emissiveColor = B.Color3.FromHexString('#00d9ff');
    underglowMat.alpha = 0.45;
    underglowMat.disableLighting = true;

    const policeRedOn = new B.StandardMaterial('police-red-on', scene);
    policeRedOn.diffuseColor = B.Color3.FromHexString('#ff2442');
    policeRedOn.emissiveColor = B.Color3.FromHexString('#ff1a3a');
    policeRedOn.disableLighting = true;

    const policeBlueOn = new B.StandardMaterial('police-blue-on', scene);
    policeBlueOn.diffuseColor = B.Color3.FromHexString('#2288ff');
    policeBlueOn.emissiveColor = B.Color3.FromHexString('#1a7aff');
    policeBlueOn.disableLighting = true;

    const scratchObstacles: Array<{
      x: number;
      z: number;
      yaw?: number;
      speed?: number;
      model?: CarState['model'];
      radius: number;
    }> = [];

    const playerHeadlight = new B.SpotLight(
      'player-vehicle-headlight',
      new B.Vector3(0, 1, 0),
      new B.Vector3(0, -0.18, 1),
      Math.PI / 3.2,
      14,
      scene,
    );
    playerHeadlight.diffuse = B.Color3.FromHexString('#e8f4ff');
    playerHeadlight.intensity = 0;
    playerHeadlight.range = 46;

    const playerUnderglow = new B.PointLight(
      'player-vehicle-underglow',
      new B.Vector3(0, 0.25, 0),
      scene,
    );
    playerUnderglow.diffuse = B.Color3.FromHexString('#00e5ff');
    playerUnderglow.intensity = 0;
    playerUnderglow.range = 7.5;

    // Lightweight pooled smoke emitter for tire drifts & damaged engines.
    const smokeTex = new B.DynamicTexture(
      'car-smoke-tex',
      { width: 32, height: 32 },
      scene,
      false,
    );
    const sCtx = smokeTex.getContext();
    if (sCtx && typeof sCtx.createRadialGradient === 'function') {
      const grad = sCtx.createRadialGradient(16, 16, 2, 16, 16, 15);
      grad.addColorStop(0, 'rgba(225,232,240,0.65)');
      grad.addColorStop(1, 'rgba(225,232,240,0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 32, 32);
      smokeTex.update();
    }
    const smokeAnchor = new B.TransformNode('car-smoke-anchor', scene);
    const carSmoke = new B.ParticleSystem('car-smoke', 120, scene);
    carSmoke.particleTexture = smokeTex;
    carSmoke.emitter = smokeAnchor as unknown as AbstractMesh;
    carSmoke.minEmitBox = new B.Vector3(-0.6, 0, -0.4);
    carSmoke.maxEmitBox = new B.Vector3(0.6, 0.2, 0.4);
    carSmoke.color1 = new B.Color4(0.85, 0.88, 0.92, 0.42);
    carSmoke.color2 = new B.Color4(0.55, 0.58, 0.62, 0.25);
    carSmoke.colorDead = new B.Color4(0.3, 0.32, 0.35, 0);
    carSmoke.minSize = 0.35;
    carSmoke.maxSize = 0.85;
    carSmoke.minLifeTime = 0.35;
    carSmoke.maxLifeTime = 0.75;
    carSmoke.emitRate = 0;
    carSmoke.direction1 = new B.Vector3(-0.4, 1.2, -0.4);
    carSmoke.direction2 = new B.Vector3(0.4, 2.1, 0.4);
    carSmoke.minEmitPower = 0.6;
    carSmoke.maxEmitPower = 1.4;
    carSmoke.start();

    const cars: {
      root: B.TransformNode;
      state: CarState;
      traffic: boolean;
      role: 'civilian' | 'police';
      ai: TrafficAgent;
      driver?: B.TransformNode;
      driverClips?: ReturnType<
        AssetContainer['instantiateModelsToScene']
      >['animationGroups'];
      lodTime: number;
      suspension: { value: number; velocity: number };
      goal: number;
      wheels: { node: B.TransformNode; base: B.Quaternion; front: boolean }[];
      steeringWheel?: { node: B.TransformNode; base: B.Quaternion };
      headlights: B.Mesh[];
      taillights: B.Mesh[];
      underglow?: B.Mesh;
      policeLeft?: B.Mesh;
      policeRight?: B.Mesh;
      roll: number;
      steer: number;
      chassisPitch: number;
      chassisRoll: number;
      prevSpeed: number;
      prevYaw: number;
      integrity: number;
    }[] = [];
    const actors: {
      root: B.TransformNode;
      walker: Walker;
      route: Position2[];
      clips: ReturnType<
        AssetContainer['instantiateModelsToScene']
      >['animationGroups'];
      motion: string;
      brain: ResidentState;
      activity: 'commute' | 'stroll' | 'seated' | 'shop' | 'park' | 'wait';
      id: number;
      appearance: string;
      identity: ReturnType<typeof residentIdentity>;
      phone?: B.Mesh;
      socialWith?: number;
      seatId?: string;
      standFrom?: { x: number; y: number; z: number };
      timer: number;
      coarseTime: number;
      plan?: PopulationPlan;
    }[] = [];
    const carStarts = VEHICLE_SPAWNS;
    for (let i = 0; i < carStarts.length; i++) {
      const asset = i === 0 ? carAsset : i % 2 === 1 ? suvAsset : hatchAsset;
      const copy = asset.instantiateModelsToScene(
        (n) => `car-${i}-${n}`,
        false,
        {
          doNotInstantiate: false,
        },
      );
      const root = new B.TransformNode(`vehicle-${i}`, scene);
      root.scaling.setAll(0.86);
      for (const n of copy.rootNodes) n.parent = root;
      const [x, z, yaw] = carStarts[i];
      for (const m of root.getChildMeshes()) {
        m.isPickable = false;
        m.receiveShadows = true;
        shadow.addShadowCaster(m);
      }
      const bounds =
        i === 5
          ? [101, 245, -180, -108]
          : i === 6
            ? [-245, -101, -180, -108]
            : i === 7
              ? [-173, -29, 140, 212]
              : i === 8
                ? [101, 245, 140, 212]
                : i === 9
                  ? [-101, 101, 212, 284]
                  : i === 10
                    ? [-245, -101, -36, 28]
                    : i === 11
                      ? [101, 173, -36, 68]
                      : [29, 101, -36, 28];
      const expandedCircuit = EXTENSION_TRAFFIC[i - EXTENSION_TRAFFIC_START];
      const [left, right, top, bottom] = expandedCircuit ?? bounds;
      const circuit = laneCircuit([
        { x: left, z: bottom },
        { x: right, z: bottom },
        { x: right, z: top },
        { x: left, z: top },
      ]);
      let target = 0,
        closest = Infinity;
      for (let k = 0; k < circuit.length; k++) {
        const a = circuit[(k + circuit.length - 1) % circuit.length],
          b = circuit[k],
          dx = b.x - a.x,
          dz = b.z - a.z,
          l = dx * dx + dz * dz;
        const t = Math.max(
            0,
            Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / Math.max(0.001, l)),
          ),
          d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
        if (d < closest) {
          closest = d;
          target = k;
        }
      }
      const traffic =
        i === 1 || i === 2 || (i >= 5 && i < 12) || !!expandedCircuit;
      let driver: B.TransformNode | undefined;
      let driverClips:
        | ReturnType<
            AssetContainer['instantiateModelsToScene']
          >['animationGroups']
        | undefined;
      if (traffic || i === COMMUTER_TRIP.car) {
        const copy = instantiatePedestrianAsset(hero, 1000 + i);
        driver = new B.TransformNode(`traffic-driver-${i}`, scene);
        copy.rootNodes.forEach((n) => (n.parent = driver!));
        driver.scaling.setAll(0.86);
        driverClips = copy.animationGroups;
        for (const g of driverClips) {
          g.stop();
          g.name = g.name.replace(/^pedestrian-\d+-/, '');
        }
        const sit = driverClips.find((g) => g.name === 'SitUrban');
        sit?.start(true);
        sit?.pause();
        if (sit) sit.goToFrame((sit.from + sit.to) / 2);
        driver.getChildMeshes().forEach((m) => {
          m.isPickable = false;
          m.receiveShadows = true;
        });
      }
      const carModel = i === 0 ? 'concept' : i % 2 ? 'suv' : 'hatch';
      const prof = VEHICLE_PROFILES[carModel];
      const headlights: B.Mesh[] = [];
      const taillights: B.Mesh[] = [];
      for (const side of [-1, 1]) {
        const hl = B.MeshBuilder.CreateBox(
          `car-${i}-hl-${side}`,
          { width: 0.28, height: 0.12, depth: 0.08 },
          scene,
        );
        hl.parent = root;
        hl.position.set(
          side * (prof.halfWidth * 0.68),
          0.62,
          prof.offsetZ + prof.halfLength * 1.08,
        );
        hl.material = headlightMat;
        hl.isPickable = false;
        hl.setEnabled(false);
        headlights.push(hl);

        const tl = B.MeshBuilder.CreateBox(
          `car-${i}-tl-${side}`,
          { width: 0.34, height: 0.11, depth: 0.08 },
          scene,
        );
        tl.parent = root;
        tl.position.set(
          side * (prof.halfWidth * 0.68),
          0.68,
          prof.offsetZ - prof.halfLength * 1.08,
        );
        tl.material = brakelightMat;
        tl.isPickable = false;
        tl.setEnabled(false);
        taillights.push(tl);
      }
      let underglow: B.Mesh | undefined;
      if (carModel === 'concept') {
        underglow = B.MeshBuilder.CreatePlane(
          `car-${i}-underglow`,
          { width: prof.halfWidth * 1.8, height: prof.halfLength * 1.75 },
          scene,
        );
        underglow.parent = root;
        underglow.position.set(0, 0.08, prof.offsetZ);
        underglow.rotation.x = Math.PI / 2;
        underglow.material = underglowMat;
        underglow.isPickable = false;
        underglow.setEnabled(false);
      }

      cars.push({
        root,
        state: {
          x,
          z,
          yaw,
          speed: 0,
          nitro: 100,
          model: carModel,
        },
        steeringWheel: (() => {
          const node = root
            .getDescendants()
            .find((n) =>
              n.name.endsWith(
                i === 0 ? 'InteriorSteeringCylinder' : 'SteeringWheel',
              ),
            ) as B.TransformNode | undefined;
          return node
            ? {
                node,
                base:
                  node.rotationQuaternion?.clone() ??
                  B.Quaternion.FromEulerAngles(
                    node.rotation.x,
                    node.rotation.y,
                    node.rotation.z,
                  ),
              }
            : undefined;
        })(),
        traffic,
        role: i === 5 || i === 23 ? 'police' : 'civilian',
        ai: { route: circuit, goal: target, waiting: null, blockedFor: 0 },
        driver,
        driverClips,
        lodTime: 0,
        suspension: { value: groundHeight(z, x), velocity: 0 },
        goal: i === 1 ? 1 : 2,
        headlights,
        taillights,
        underglow,
        roll: 0,
        steer: 0,
        chassisPitch: 0,
        chassisRoll: 0,
        prevSpeed: 0,
        prevYaw: yaw,
        integrity: 100,
        wheels: (
          root
            .getDescendants()
            .filter((n) =>
              /^car-\d+-Wheel(Front|Rear)[LR]$/.test(n.name),
            ) as B.TransformNode[]
        ).map((node) => {
          const front = node.name.includes('Front');
          const initial =
            node.rotationQuaternion?.clone() ??
            B.Quaternion.FromEulerAngles(
              node.rotation.x,
              node.rotation.y,
              node.rotation.z,
            );
          return {
            node,
            front,
            base:
              front && i === 0
                ? B.Quaternion.RotationAxis(
                    new B.Vector3(0, 0, 1),
                    Math.PI / 6,
                  ).multiply(initial)
                : initial,
          };
        }),
      });
    }
    for (const patrol of cars.filter((c) => c.role === 'police')) {
      const texture = new B.DynamicTexture(
        'CodeVerse fictional police livery',
        { width: 512, height: 128 },
        scene,
        false,
      );
      texture.drawText(
        'CITY POLICE',
        null,
        88,
        'bold 66px sans-serif',
        '#193747',
        '#e4e7df',
        false,
      );
      const livery = new B.PBRMaterial('police door enamel', scene);
      livery.albedoTexture = texture;
      livery.roughness = 0.38;
      livery.metallic = 0.1;
      for (const side of [-1, 1]) {
        const patch = B.MeshBuilder.CreatePlane(
          'city police door marking',
          { width: 1.7, height: 0.32, sideOrientation: B.Mesh.DOUBLESIDE },
          scene,
        );
        patch.parent = patrol.root;
        patch.position.set(side * 1.005, 0.75, -0.05);
        patch.rotation.y = (side * Math.PI) / 2;
        patch.material = livery;
        patch.isPickable = false;
      }
      const barLeft = B.MeshBuilder.CreateBox(
        'patrol roof lightbar left',
        { width: 0.56, height: 0.095, depth: 0.25 },
        scene,
      );
      barLeft.parent = patrol.root;
      barLeft.position.set(-0.28, 1.88, -0.2);
      barLeft.material = policeRedOn;
      barLeft.isPickable = false;

      const barRight = B.MeshBuilder.CreateBox(
        'patrol roof lightbar right',
        { width: 0.56, height: 0.095, depth: 0.25 },
        scene,
      );
      barRight.parent = patrol.root;
      barRight.position.set(0.28, 1.88, -0.2);
      barRight.material = policeBlueOn;
      barRight.isPickable = false;

      patrol.policeLeft = barLeft;
      patrol.policeRight = barRight;
    }
    const route = [
      { x: -23.5, z: 23.5 },
      { x: 23.5, z: 23.5 },
      { x: 23.5, z: -27 },
      { x: -23.5, z: -27 },
    ];
    const market = MARKET_WALK_ROUTE;
    const dormantResidents = new Map<
      number,
      { walker: Walker; timer: number }
    >();
    function spawnActor(
      i: number,
      path: Position2[],
      activity: (typeof actors)[number]['activity'],
      plan?: PopulationPlan,
    ) {
      const appearance = plan?.appearance ?? i % 6;
      const source =
        i === 15 || (i < 16 && appearance === 5)
          ? hero
          : residentAssets[appearance % residentAssets.length];
      const copy = instantiatePedestrianAsset(source, i);
      const root = new B.TransformNode(`pedestrian-controller-${i}`, scene);
      for (const n of copy.rootNodes) n.parent = root;
      root.scaling.setAll([0.97, 1.015, 0.99, 1.025][i % 4]);
      const p = path[i % path.length];
      root.position.set(p.x, groundHeight(p.z, p.x), p.z);
      const walker: Walker = {
        ...p,
        goal: (i + 1) % path.length,
        wait: (i % 4) * 1.1,
        blocked: 0,
        yaw: 0,
        speed: 0,
        pace: plan?.pace ?? [0.92, 1.22, 1.08, 1.31][i % 4],
        dwell: [2.3, 0.7, 1.3, 0.9][i % 4],
      };
      for (const m of root.getChildMeshes()) {
        m.isPickable = false;
        m.receiveShadows = true;
        shadow.addShadowCaster(m);
      }
      for (const group of copy.animationGroups) {
        group.stop();
        group.name = group.name.replace(/^pedestrian-\d+-/, '');
        group.enableBlending = true;
        group.blendingSpeed = 0.12;
      }
      if (!root.getChildMeshes().some((m) => m.skeleton))
        throw new Error(
          `Pedestrian ${i} has no skinned mesh; clone the parentless asset before attaching its original roots to the player`,
        );
      const phoneActivity = libraryResidents.includes(source)
        ? attachPhoneActivity(root, scene)
        : undefined;
      if (phoneActivity) copy.animationGroups.push(phoneActivity.group);
      const remembered = dormantResidents.get(i);
      if (remembered) {
        Object.assign(walker, remembered.walker);
        root.position.set(walker.x, groundHeight(walker.z, walker.x), walker.z);
        dormantResidents.delete(i);
      }
      const idle = copy.animationGroups.find((g) => g.name === 'Idle');
      if (idle) {
        idle.enableBlending = false;
        idle.start(true);
        idle.goToFrame(idle.from + ((i * 0.381) % 1) * (idle.to - idle.from));
        idle.enableBlending = true;
      }
      actors.push({
        root,
        walker,
        id: i,
        identity: residentIdentity(i, activity),
        appearance:
          source === hero
            ? 'hero'
            : (optionalResidentNames.get(source) ??
              [
                'summer casual',
                'office skirt',
                'casual trousers',
                'belted jacket and boots',
                'shorts and trainers',
                'older resident / overcoat',
                'older resident / knitted shawl',
                'gardener / hat and boots',
              ][residentAssets.indexOf(source)]),
        phone: phoneActivity?.phone,
        timer: remembered?.timer ?? 0,
        coarseTime: 0,
        plan,
        route: path,
        clips: copy.animationGroups,
        motion: 'Idle',
        brain: 'resting',
        activity,
      });
    }
    const campus = [
      { x: 39, z: -43.5 },
      { x: 92, z: -43.5 },
      { x: 92, z: -99 },
      { x: 39, z: -99 },
    ];
    const west = [
      { x: -92, z: 148 },
      { x: -39, z: 148 },
      { x: -39, z: 202 },
      { x: -92, z: 202 },
    ];
    const crossing = [
      { x: 23.5, z: 34.3 },
      { x: 34.5, z: 34.3 },
      { x: 34.5, z: 21.7 },
      { x: 23.5, z: 21.7 },
    ];
    for (let i = 0; i < 16; i++)
      spawnActor(
        i,
        i === 15
          ? COMMUTER_TRIP.approach
          : i === 0
            ? [
                { x: -16, z: 38.4 },
                { x: -12, z: 38.4 },
              ]
            : i === 1
              ? crossing
              : i === 13
                ? [
                    { x: -8, z: 10.4 },
                    { x: -12, z: 10.4 },
                  ]
                : [route, market, campus, west][Math.floor(i / 4)],
        i === 13 ? 'park' : i % 3 ? 'commute' : 'stroll',
      );
    const seated = actors.find((a) => a.id === 13)!;
    seated.seatId = CITY_SEATS.find((s) => s.x === -8 && s.z === 9)!.id;
    // A reserved seat starts with its actual occupant on it, not at a path
    // endpoint easing in from the side while the prompt already says occupied.
    {
      const s = CITY_SEATS.find((s) => s.id === seated.seatId)!;
      seated.walker.x = s.x;
      seated.walker.z = s.z;
      seated.walker.yaw = s.yaw;
      seated.root.position.set(
        s.x,
        groundHeight(s.z, s.x) + s.height - 0.55,
        s.z,
      );
      seated.root.rotation.y = s.yaw;
    }
    const journey = new CommuterJourney();
    const ownedCar = cars[COMMUTER_TRIP.car];
    ownedCar.ai = {
      route: commuterRoute(),
      goal: 0,
      waiting: null,
      blockedFor: 0,
    };
    let ownerExit: Position2 | undefined;
    const ownerHidden = () =>
      ['boarding', 'driving', 'parking', 'alighting'].includes(journey.phase);
    const plans = populationPlans();
    let populationTick = 0;
    function disposeActor(a: (typeof actors)[number]) {
      seatClaims.releaseAll(`npc-${a.id}`);
      a.clips.forEach((g) => g.dispose());
      const skeletons = new Set(a.root.getChildMeshes().map((m) => m.skeleton));
      for (const m of a.root.getChildMeshes()) {
        shadow.removeShadowCaster(m);
      }
      // Only the phone casing is actor-owned; source outfit textures/materials
      // must survive retirement of one independently skinned actor.
      a.phone?.material?.dispose(false, false);
      a.root.dispose();
      for (const sk of skeletons) sk?.dispose();
    }
    seatClaims.claim(
      CITY_SEATS.find((s) => s.x === -8 && s.z === 9)!.id,
      'npc-13',
    );
    let occupiedCar = 0;
    let driving = false,
      clock = 0;
    function applyCar(car: (typeof cars)[number], dt = 0) {
      const spec = VEHICLE_SPECS[car.state.model ?? 'concept'].suspension,
        target = groundHeight(car.state.z, car.state.x) + spec.rideHeight;
      if (dt > 0.0001) {
        dampSpring(
          car.suspension,
          target,
          spec.frequency * Math.PI * 2 * spec.damping,
          dt,
        );
        car.suspension.value = Math.max(
          target - spec.travel,
          Math.min(target + spec.travel, car.suspension.value),
        );
        const accel = Math.max(
          -14,
          Math.min(14, (car.state.speed - car.prevSpeed) / dt),
        );
        const yawRate =
          Math.atan2(
            Math.sin(car.state.yaw - car.prevYaw),
            Math.cos(car.state.yaw - car.prevYaw),
          ) / dt;
        const latG = Math.max(-12, Math.min(12, car.state.speed * yawRate));
        const targetPitch = -accel * 0.0032;
        const targetRoll = latG * 0.0045;
        const blend = 1 - Math.exp(-dt * 9);
        car.chassisPitch += (targetPitch - car.chassisPitch) * blend;
        car.chassisRoll += (targetRoll - car.chassisRoll) * blend;
      } else {
        car.suspension.value = target;
      }
      car.prevSpeed = car.state.speed;
      car.prevYaw = car.state.yaw;
      car.root.position.set(car.state.x, car.suspension.value, car.state.z);
      car.root.rotation.set(car.chassisPitch, car.state.yaw, car.chassisRoll);
    }
    cars.forEach((c) => applyCar(c));
    // Physical contact only. Forecast/yield belongs to AI, never the driver's
    // collision callback. The old 2.4m NPC / 3.8m car bubbles were invisible walls.
    const occupied = (x: number, z: number, ignore = -1, yaw = 0) => {
      const car = { x, z, yaw, model: cars[ignore]?.state.model };
      return (
        cars.some(
          (c, i) =>
            i !== ignore &&
            Math.abs(x - c.state.x) < 6 &&
            Math.abs(z - c.state.z) < 6 &&
            carsOverlap(car, c.state),
        ) ||
        actors.some(
          (a) =>
            !(a.id === 15 && ownerHidden()) &&
            Math.abs(x - a.walker.x) < 4 &&
            Math.abs(z - a.walker.z) < 4 &&
            circleHitsCar(car, a.walker.x, a.walker.z, 0.25),
        )
      );
    };
    const occupiedFoot = (x: number, z: number, ignore = -1) =>
      cars.some((c, i) => i !== ignore && circleHitsCar(c.state, x, z, 0.3)) ||
      actors.some((a) => Math.hypot(a.walker.x - x, a.walker.z - z) < 0.52);
    const conversations = new ResidentConversations();
    const publishConversation = () =>
      gameBridge.publishConversation(
        conversations.current ? { ...conversations.current } : null,
      );
    const endConversation = () => {
      const actor = actors.find((a) => a.id === conversations.current?.id);
      if (actor) actor.brain = 'resting';
      conversations.end();
      publishConversation();
    };
    let playerFocus: Position2 = { x: 0, z: 18 };
    let impactSpeed = 0;
    return {
      endConversation,
      conversationAction(action: string, player: Position2) {
        const actor = actors.find((a) => a.id === conversations.current?.id);
        if (
          !actor ||
          Math.hypot(actor.walker.x - player.x, actor.walker.z - player.z) > 3.4
        ) {
          endConversation();
          return false;
        }
        if (action === 'directions') {
          conversations.directions(actor.walker);
          publishConversation();
          return true;
        }
        if (action === 'mark' && conversations.current?.destination) {
          gameBridge.publishWaypoint(conversations.current.destination);
        }
        endConversation();
        return false;
      },
      residentInteractions(player: Position2) {
        if (driving || conversations.current) return [];
        return actors
          .filter(
            (a) =>
              a.id !== 15 &&
              !a.seatId &&
              a.root.isEnabled() &&
              a.brain !== 'evading' &&
              Math.hypot(a.walker.x - player.x, a.walker.z - player.z) < 2.6 &&
              clearWalkSegment(player, a.walker),
          )
          .map((a) => ({
            kind: 'resident' as const,
            hint: 'Local directions · E to talk, Escape to end',
            id: `resident-${a.id}`,
            position: a.walker,
            radius: 2.6,
            priority: 3,
            directional: true,
            label: `Talk to ${a.identity.name}`,
            perform: () => {
              if (
                Math.hypot(a.walker.x - player.x, a.walker.z - player.z) >
                  2.6 ||
                !conversations.begin(a.id, a.activity, a.walker)
              )
                return false;
              a.brain = 'conversing';
              a.walker.speed = 0;
              a.root.rotation.y = Math.atan2(
                player.x - a.walker.x,
                player.z - a.walker.z,
              );
              a.clips.find((g) => g.name === a.motion)?.stop();
              a.clips.find((g) => g.name === 'Idle')?.start(true);
              a.motion = 'Idle';
              publishConversation();
              return true;
            },
          }));
      },
      characterSource(key: 'hero' | 'adult01' | 'adult04' | 'adult07') {
        return {
          hero,
          adult01: casualResident,
          adult04,
          adult07: jacketResident,
        }[key];
      },
      get clock() {
        return clock;
      },
      casters() {
        return [
          ...cars.flatMap((c) => c.root.getChildMeshes()),
          ...actors.flatMap((a) => a.root.getChildMeshes()),
        ];
      },
      get impactSpeed() {
        return impactSpeed;
      },
      get driving() {
        return driving;
      },
      get seatPose() {
        return occupiedCar === 0 ? 'Sit' : 'SitUrban';
      },
      get vehicleGround() {
        return cars[occupiedCar].root.position.y;
      },
      get model() {
        return cars[occupiedCar].state.model ?? 'concept';
      },
      get steering() {
        return cars[occupiedCar].steer;
      },
      get vehicle() {
        return cars[occupiedCar].state;
      },
      cameraVolumes(out: CanopyVolume[]) {
        out.length = 0;
        for (let i = 0; i < cars.length; i++) {
          if (driving && i === occupiedCar) continue;
          const c = cars[i];
          if (!c.root.isEnabled()) continue;
          out.push({
            center: { x: c.state.x, y: 0.6, z: c.state.z },
            yaw: c.state.yaw,
            radius: { x: 1.35, y: 0.8, z: 2.4 },
          });
        }
        for (let i = 0; i < actors.length; i++) {
          const a = actors[i];
          if (!a.root.isEnabled()) continue;
          out.push({
            center: { x: a.walker.x, y: 0.9, z: a.walker.z },
            radius: { x: 0.35, y: 0.9, z: 0.35 },
          });
        }
        return out;
      },
      nearestPoliceDistance(p: Position2) {
        let best = Infinity;
        for (const c of cars) {
          if (c.role !== 'police' || !c.root.isEnabled()) continue;
          const d = Math.hypot(c.state.x - p.x, c.state.z - p.z);
          if (d < best) best = d;
        }
        return best;
      },
      get vehicleIntegrity() {
        return Math.round(cars[occupiedCar].integrity);
      },
      setNeonColor(hex: string) {
        const c = B.Color3.FromHexString(hex);
        underglowMat.diffuseColor.copyFrom(c);
        underglowMat.emissiveColor.copyFrom(c);
        playerUnderglow.diffuse.copyFrom(c);
      },
      repairVehicle() {
        cars[occupiedCar].integrity = 100;
      },
      honkHorn(p: Position2) {
        for (const a of actors) {
          if (a.seatId || !a.root.isEnabled()) continue;
          const dx = a.walker.x - p.x;
          const dz = a.walker.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 14 && d > 0.2) {
            a.brain = 'evading';
            const step = moveWithCollision(
              a.walker,
              (dx / d) * 1.4,
              (dz / d) * 1.4,
            );
            a.walker.x = step.x;
            a.walker.z = step.z;
            a.walker.wait = 0;
          }
        }
      },
      availableVehicles(p: Position2) {
        return cars
          .map((c, i) => ({ c, i }))
          .filter(
            ({ c, i }) =>
              i !== COMMUTER_TRIP.car &&
              (!c.traffic || Math.abs(c.state.speed) < 6.5) &&
              !c.root.isDisposed() &&
              c.root.isEnabled() &&
              !(driving && i === occupiedCar),
          )
          .map(({ c, i }) => ({
            id: i,
            x: c.state.x,
            z: c.state.z,
            hijack: c.traffic,
            label: c.traffic
              ? `Hijack ${VEHICLE_SPECS[c.state.model ?? 'concept'].class}`
              : VEHICLE_SPECS[c.state.model ?? 'concept'].class,
          }))
          .sort(
            (a, b) =>
              Number(a.hijack) - Number(b.hijack) ||
              Math.hypot(p.x - a.x, p.z - a.z) -
                Math.hypot(p.x - b.x, p.z - b.z),
          );
      },
      nearby(p: Position2) {
        if (driving) return false;
        return this.availableVehicles(p).some(
          (c) => Math.hypot(p.x - c.x, p.z - c.z) < 4.4,
        );
      },
      entryUnavailable(p: Position2, id: number) {
        if (driving) return 'Already in a vehicle';
        const c = cars[id];
        return !c || !clearWalkSegment(p, c.state)
          ? 'Approach from an open side'
          : undefined;
      },
      exitUnavailable() {
        if (!driving) return undefined;
        if (Math.abs(cars[occupiedCar].state.speed) > 0.6)
          return 'Stop the vehicle to exit';
        return safeExit(cars[occupiedCar].state, (x, z) =>
          occupiedFoot(x, z, occupiedCar),
        )
          ? undefined
          : 'Exit obstructed — move to a clear space';
      },
      blocks(p: Position2) {
        return (
          cars.some((c) => circleHitsCar(c.state, p.x, p.z, 0.3)) ||
          actors.some(
            (a) => Math.hypot(a.walker.x - p.x, a.walker.z - p.z) < 0.5,
          )
        );
      },
      interact(
        player: B.TransformNode,
        vehicleId?: number,
        onHijack?: () => void,
      ) {
        if (driving) {
          if (Math.abs(cars[occupiedCar].state.speed) > 0.6) return;
          const exit = safeExit(cars[occupiedCar].state, (x, z) =>
            occupiedFoot(x, z, occupiedCar),
          );
          if (!exit) return;
          player.position.set(exit.x, groundHeight(exit.z, exit.x), exit.z);
          player.setEnabled(true);
          player.scaling.setAll(1);
          driving = false;
          cars[occupiedCar].state.speed = 0;
        } else if (this.nearby(player.position)) {
          const target = this.availableVehicles(player.position).find(
            (c) =>
              (vehicleId === undefined || c.id === vehicleId) &&
              Math.hypot(player.position.x - c.x, player.position.z - c.z) <
                4.4,
          );
          if (!target || this.entryUnavailable(player.position, target.id))
            return;
          occupiedCar = target.id;
          const hijacked = cars[occupiedCar];
          if (hijacked.traffic) {
            hijacked.traffic = false;
            hijacked.driver?.setEnabled(false);
            onHijack?.();
          }
          driving = true;
          player.setEnabled(true);
          player.scaling.setAll(0.86);
          player.rotation.y = cars[occupiedCar].state.yaw;
        }
      },
      reset(player: B.TransformNode) {
        cars[occupiedCar].state.speed = 0;
        driving = false;
        occupiedCar = 0;
        player.scaling.setAll(1);
        player.setEnabled(true);
        cars[occupiedCar].state = {
          x: 18,
          z: 21.5,
          yaw: Math.PI / 2,
          speed: 0,
          model: 'concept',
        };
        applyCar(cars[occupiedCar]);
      },
      update(
        dt: number,
        keys: Set<string>,
        player: B.TransformNode,
        paused: boolean,
        options?: {
          roadGrip?: number;
          headlights?: boolean;
          nightFactor?: number;
          wantedStars?: number;
          hour?: number;
          npcCap?: number;
          spotLights?: boolean;
        },
      ) {
        impactSpeed = 0;
        playerFocus = { x: player.position.x, z: player.position.z };
        const roadGrip = options?.roadGrip ?? 1;
        const headlightsOn = options?.headlights ?? true;
        const nightFactor = options?.nightFactor ?? 0;
        const wantedStars = options?.wantedStars ?? 0;
        const npcCap = options?.npcCap ?? 36;
        const spotLights = options?.spotLights ?? true;
        if (paused) {
          playerHeadlight.intensity = 0;
          playerUnderglow.intensity = 0;
          for (const a of actors)
            for (const g of a.clips)
              g.speedRatio =
                conversations.current?.id === a.id && g.name === 'Idle' ? 1 : 0;
          return;
        }
        clock += dt;
        const currentHour = options?.hour ?? (10 + clock / 600) % 24;
        populationTick += dt;
        if (populationTick > 1) {
          populationTick = 0;
          for (let k = actors.length - 1; k >= 0; k--) {
            const a = actors[k];
            if (
              a.plan &&
              Math.hypot(
                a.walker.x - player.position.x,
                a.walker.z - player.position.z,
              ) > 165
            ) {
              dormantResidents.set(a.id, {
                walker: { ...a.walker },
                timer: a.timer,
              });
              disposeActor(a);
              actors.splice(k, 1);
            }
          }
          const hour = currentHour;
          const candidates = plans
            .filter(
              (p) =>
                !actors.some((a) => a.id === p.id) &&
                residentActive(p, hour) &&
                Math.hypot(
                  (dormantResidents.get(p.id)?.walker.x ??
                    p.route[p.id % p.route.length].x) - player.position.x,
                  (dormantResidents.get(p.id)?.walker.z ??
                    p.route[p.id % p.route.length].z) - player.position.z,
                ) < 115 &&
                Math.hypot(
                  (dormantResidents.get(p.id)?.walker.x ??
                    p.route[p.id % p.route.length].x) - player.position.x,
                  (dormantResidents.get(p.id)?.walker.z ??
                    p.route[p.id % p.route.length].z) - player.position.z,
                ) > 18,
            )
            .sort(
              (a, b) =>
                Math.hypot(
                  a.route[0].x - player.position.x,
                  a.route[0].z - player.position.z,
                ) -
                Math.hypot(
                  b.route[0].x - player.position.x,
                  b.route[0].z - player.position.z,
                ),
            );
          for (const plan of candidates) {
            if (
              actors.filter((a) => a.root.isEnabled()).length >=
              Math.min(npcCap, populationCapacity(scene.getEngine().getFps()))
            )
              break;
            if (
              actors.filter((a) => a.plan?.district === plan.district).length >=
              populationBudget(plan.district, hour)
            )
              continue;
            const start =
              dormantResidents.get(plan.id)?.walker ??
              plan.route[plan.id % plan.route.length];
            if (
              actors.filter(
                (a) =>
                  Math.hypot(a.walker.x - start.x, a.walker.z - start.z) < 22,
              ).length >= 5
            )
              continue;
            if (occupiedFoot(start.x, start.z)) continue;
            const camera = scene.activeCamera,
              direction = camera?.getForwardRay().direction;
            const dx = start.x - player.position.x,
              dz = start.z - player.position.z,
              d = Math.hypot(dx, dz);
            if (
              d < 18 ||
              (d < 65 &&
                direction &&
                (dx * direction.x + dz * direction.z) / Math.max(0.001, d) >
                  0.25)
            )
              continue;
            spawnActor(plan.id, plan.route, plan.activity, plan);
          }
        }

        if (driving) {
          cars[occupiedCar].state = stepCar(
            cars[occupiedCar].state,
            {
              throttle:
                Number(keys.has('w') || keys.has('arrowup')) -
                Number(keys.has('s') || keys.has('arrowdown')),
              steer:
                Number(keys.has('d') || keys.has('arrowright')) -
                Number(keys.has('a') || keys.has('arrowleft')),
              brake: keys.has(' '),
              boost: keys.has('shift'),
            },
            dt,
            (x, z, yaw) => occupied(x, z, occupiedCar, yaw),
            (speed) => {
              impactSpeed = Math.max(impactSpeed, speed);
              if (speed > 4) {
                cars[occupiedCar].integrity = Math.max(
                  15,
                  cars[occupiedCar].integrity - Math.min(28, speed * 1.35),
                );
              }
            },
            roadGrip,
          );
        }
        ownedCar.traffic =
          journey.phase === 'driving' || journey.phase === 'parking';
        for (let i = 1; i < cars.length; i++) {
          const c = cars[i];
          if (!c.traffic || (driving && i === occupiedCar)) continue;
          const distance = Math.hypot(
            c.state.x - player.position.x,
            c.state.z - player.position.z,
          );
          c.lodTime += dt;
          if (c.lodTime < (distance < 95 ? 0 : 0.35)) continue;
          const step = c.lodTime;
          c.lodTime = 0;
          scratchObstacles.length = 0;
          for (let j = 0; j < cars.length; j++) {
            const other = cars[j];
            if (
              other !== c &&
              Math.abs(other.state.x - c.state.x) < 42 &&
              Math.abs(other.state.z - c.state.z) < 42
            ) {
              scratchObstacles.push({
                x: other.state.x,
                z: other.state.z,
                yaw: other.state.yaw,
                speed: other.state.speed,
                model: other.state.model,
                radius: 1.85,
              });
            }
          }
          for (let j = 0; j < actors.length; j++) {
            const a = actors[j];
            if (
              !(a.id === 15 && ownerHidden()) &&
              Math.abs(a.walker.x - c.state.x) < 28 &&
              Math.abs(a.walker.z - c.state.z) < 28
            ) {
              scratchObstacles.push({
                x: a.walker.x,
                z: a.walker.z,
                yaw: a.walker.yaw,
                speed: a.walker.speed,
                radius: 0.3,
              });
            }
          }
          if (!driving) {
            scratchObstacles.push({
              x: player.position.x,
              z: player.position.z,
              radius: 0.3,
            });
          }
          const pursuing =
            c.role === 'police' &&
            wantedStars > 0 &&
            distance < (wantedStars >= 4 ? 220 : 140);
          for (let elapsed = 0; elapsed < step - 0.000001;) {
            const h = Math.min(0.05, step - elapsed);
            let input: ReturnType<typeof trafficInput>;
            if (pursuing) {
              const targetYaw = Math.atan2(
                player.position.x - c.state.x,
                player.position.z - c.state.z,
              );
              const yawErr = Math.atan2(
                Math.sin(targetYaw - c.state.yaw),
                Math.cos(targetYaw - c.state.yaw),
              );
              const stopForTarget = distance < (wantedStars >= 3 ? 5.8 : 7.5);
              input = {
                throttle: stopForTarget ? 0 : wantedStars >= 3 ? 1 : 0.88,
                steer: Math.max(-1, Math.min(1, -yawErr * 1.45)),
                brake: stopForTarget && c.state.speed > 1.5,
              };
            } else {
              input = trafficInput(
                c.state,
                c.ai,
                clock - step + elapsed,
                h,
                scratchObstacles,
                roadGrip,
              );
            }
            c.state = stepCar(
              c.state,
              input,
              h,
              (x, z, yaw) => occupied(x, z, i, yaw),
              undefined,
              roadGrip,
            );
            elapsed += h;
          }
        }
        if (!driving)
          for (const c of cars) {
            const dx = player.position.x - c.state.x,
              dz = player.position.z - c.state.z;
            if (
              Math.abs(
                dx * Math.cos(c.state.yaw) - dz * Math.sin(c.state.yaw),
              ) < 1.25 &&
              Math.abs(
                dx * Math.sin(c.state.yaw) + dz * Math.cos(c.state.yaw),
              ) < 2.45
            )
              impactSpeed = Math.max(impactSpeed, Math.abs(c.state.speed));
          }
        const strobePhase = Math.floor(clock * 8) % 2 === 0;
        const playerBraking =
          driving && (keys.has(' ') || keys.has('s') || keys.has('arrowdown'));
        const lightsVisible = headlightsOn || nightFactor > 0.2;
        cars.forEach((c, i) => {
          const isPlayerCar = driving && i === occupiedCar;
          c.steer = -(c.state.steering ?? 0);
          c.roll +=
            (c.state.speed * dt) /
            ((c.state.model === 'concept' ? 0.34 : 0.37) * 0.86);
          if (c.steeringWheel) {
            B.Quaternion.RotationAxisToRef(
              c.state.model === 'concept' ? axisY : axisZ,
              c.steer * 2,
              scratchQuatA,
            );
            c.steeringWheel.node.rotationQuaternion ??= new B.Quaternion();
            c.steeringWheel.base.multiplyToRef(
              scratchQuatA,
              c.steeringWheel.node.rotationQuaternion,
            );
          }
          applyCar(c, dt);
          const enabled = vehicleRenderWanted(
            Math.hypot(
              c.state.x - player.position.x,
              c.state.z - player.position.z,
            ),
            isPlayerCar,
            c.root.isEnabled(),
          );
          c.root.setEnabled(enabled);
          if (enabled) {
            const hlActive = isPlayerCar
              ? headlightsOn
              : c.traffic && lightsVisible;
            for (const hl of c.headlights) {
              if (hl.isEnabled() !== hlActive) hl.setEnabled(hlActive);
            }
            const brActive =
              (isPlayerCar && (playerBraking || headlightsOn)) ||
              (c.traffic && (c.ai.waiting !== null || c.state.speed < 0.2));
            for (const tl of c.taillights) {
              if (tl.isEnabled() !== brActive) tl.setEnabled(brActive);
            }
            if (c.underglow) {
              const showGlow =
                isPlayerCar && (headlightsOn || nightFactor > 0.15);
              if (c.underglow.isEnabled() !== showGlow) {
                c.underglow.setEnabled(showGlow);
              }
            }
            if (c.policeLeft && c.policeRight) {
              const activePolice =
                wantedStars > 0 || (c.traffic && nightFactor > 0.25);
              const leftOn = activePolice && strobePhase;
              const rightOn = activePolice && !strobePhase;
              if (c.policeLeft.isEnabled() !== leftOn)
                c.policeLeft.setEnabled(leftOn);
              if (c.policeRight.isEnabled() !== rightOn)
                c.policeRight.setEnabled(rightOn);
            }
          }
          if (c.driver) {
            const p = driverSeat(
              c.state,
              c.state.model ?? 'suv',
              c.root.position.y,
            );
            c.driver.position.set(p.x, p.y, p.z);
            c.driver.rotation.y = c.state.yaw;
            c.driver.setEnabled(
              c.root.isEnabled() &&
                c.traffic &&
                (c !== ownedCar ||
                  journey.phase === 'driving' ||
                  journey.phase === 'parking'),
            );
            const sit = c.driverClips?.find((g) => g.name === 'SitUrban');
            if (sit)
              sit.goToFrame(
                sit.from +
                  Math.max(0, Math.min(1, ((c.steer * 2) / 0.9 + 1) / 2)) *
                    (sit.to - sit.from),
              );
          }
          for (const wheel of c.wheels) {
            if (wheel.front) {
              B.Quaternion.RotationAxisToRef(
                c.state.model === 'concept' ? axisZ : axisY,
                c.steer,
                scratchQuatA,
              );
              scratchQuatA.multiplyToRef(wheel.base, scratchWheelBase);
            } else {
              scratchWheelBase.copyFrom(wheel.base);
            }
            B.Quaternion.RotationAxisToRef(axisX, c.roll, scratchQuatB);
            wheel.node.rotationQuaternion ??= new B.Quaternion();
            scratchWheelBase.multiplyToRef(
              scratchQuatB,
              wheel.node.rotationQuaternion,
            );
          }
        });
        if (driving && spotLights) {
          const active = cars[occupiedCar];
          const sinY = Math.sin(active.state.yaw);
          const cosY = Math.cos(active.state.yaw);
          const lit = headlightsOn && (nightFactor > 0.1 || roadGrip < 0.96);
          playerHeadlight.intensity = lit ? 2.6 + nightFactor * 2.2 : 0;
          playerHeadlight.position.set(
            active.state.x + sinY * 1.9,
            active.root.position.y + 0.85,
            active.state.z + cosY * 1.9,
          );
          playerHeadlight.direction.set(sinY, -0.18, cosY);

          const hasUnderglow =
            active.state.model === 'concept' &&
            (headlightsOn || nightFactor > 0.15);
          playerUnderglow.intensity = hasUnderglow ? 1.35 : 0;
          playerUnderglow.position.set(
            active.state.x,
            active.root.position.y + 0.22,
            active.state.z,
          );
        } else {
          playerHeadlight.intensity = 0;
          playerUnderglow.intensity = 0;
        }
        if (driving) {
          const active = cars[occupiedCar];
          const sinY = Math.sin(active.state.yaw);
          const cosY = Math.cos(active.state.yaw);
          const smoking = active.integrity < 45;
          const drifting = !!active.state.drifting;
          if (smoking || drifting) {
            const zOff = smoking ? 1.5 : -1.5;
            smokeAnchor.position.set(
              active.state.x + sinY * zOff,
              active.root.position.y + (smoking ? 0.85 : 0.18),
              active.state.z + cosY * zOff,
            );
            carSmoke.emitRate = drifting ? 45 : 24;
          } else {
            carSmoke.emitRate = 0;
          }
        } else {
          carSmoke.emitRate = 0;
        }
        if (driving) {
          const car = cars[occupiedCar],
            seat = driverSeat(
              car.state,
              car.state.model ?? 'concept',
              car.root.position.y,
            );
          player.position.set(seat.x, seat.y, seat.z);
          player.rotation.y = car.state.yaw;
        }
        for (const a of actors) {
          const distance = Math.hypot(
            a.walker.x - player.position.x,
            a.walker.z - player.position.z,
          );
          if (distance >= 105 && a.seatId) {
            const seat = CITY_SEATS.find((s) => s.id === a.seatId)!;
            seatClaims.release(seat.id, `npc-${a.id}`);
            a.seatId = undefined;
            a.walker.x = seat.x + Math.sin(seat.yaw) * 1.3;
            a.walker.z = seat.z + Math.cos(seat.yaw) * 1.3;
            a.timer = 0;
          }
          a.root.setEnabled(distance < 110);
          if (distance > 110) {
            for (const g of a.clips) g.speedRatio = 0;
          }
          if (a.id === 15) {
            // The owner is persistent across render LOD: a hidden body never
            // leaves a stale pedestrian collider beside the departed vehicle.
            const exit = safeExit(
              ownedCar.state,
              (x, z) =>
                cars.some(
                  (c, i) =>
                    i !== COMMUTER_TRIP.car &&
                    circleHitsCar(c.state, x, z, 0.3),
                ) ||
                actors.some(
                  (b) =>
                    b !== a && Math.hypot(b.walker.x - x, b.walker.z - z) < 0.7,
                ) ||
                Math.hypot(player.position.x - x, player.position.z - z) < 0.7,
            );
            const last = a.route[a.route.length - 1];
            const old = journey.phase;
            journey.step(dt, {
              atDoor:
                Math.hypot(a.walker.x - last.x, a.walker.z - last.z) < 0.3,
              parked:
                Math.hypot(ownedCar.state.x + 136, ownedCar.state.z + 195) <
                  0.8 && Math.abs(ownedCar.state.speed) < 0.3,
              exitClear: !!exit,
              distanceToParking: Math.hypot(
                ownedCar.state.x + 136,
                ownedCar.state.z + 195,
              ),
            });
            if (old !== journey.phase && journey.phase === 'alighting') {
              ownerExit = exit;
              // Apply the parking brake; do not leave a frozen nonzero speed
              // spinning the wheels after the trip stops receiving AI updates.
              ownedCar.state.speed = 0;
            }
            ownedCar.traffic =
              journey.phase === 'driving' || journey.phase === 'parking';
            ownedCar.driver?.setEnabled(
              ownedCar.root.isEnabled() && ownedCar.traffic,
            );
            if (
              old !== journey.phase &&
              journey.phase === 'on-foot' &&
              ownerExit
            ) {
              a.route = [ownerExit, ...COMMUTER_TRIP.destinationWalk.slice(1)];
              Object.assign(a.walker, {
                ...ownerExit,
                goal: 1,
                wait: 0.4,
                speed: 0,
              });
              a.root.scaling.setAll(1);
              a.coarseTime = 0;
            }
            if (ownerHidden()) {
              const p = driverSeat(
                ownedCar.state,
                ownedCar.state.model ?? 'hatch',
                ownedCar.root.position.y,
              );
              const t = Math.min(1, journey.elapsed),
                u = t * t * (3 - 2 * t);
              const boarding = journey.phase === 'boarding',
                leaving = journey.phase === 'alighting';
              const door = boarding
                ? COMMUTER_TRIP.approach.at(-1)!
                : (ownerExit ?? exit ?? p);
              const mix = boarding ? u : leaving ? 1 - u : 1;
              a.root.position.set(
                door.x + (p.x - door.x) * mix,
                groundHeight(door.z, door.x) +
                  (p.y - groundHeight(door.z, door.x)) * mix,
                door.z + (p.z - door.z) * mix,
              );
              a.root.rotation.y = ownedCar.state.yaw;
              a.root.scaling.setAll(1 - 0.14 * mix);
              a.root.setEnabled((boarding || leaving) && distance < 110);
              a.walker.x = p.x;
              a.walker.z = p.z;
              a.walker.speed = 0;
              const motion = leaving ? 'Idle' : 'SitUrban';
              if (a.motion !== motion) {
                a.clips.find((g) => g.name === a.motion)?.stop();
                const g = a.clips.find((g) => g.name === motion);
                g?.start(true);
                a.motion = motion;
              }
              for (const g of a.clips)
                g.speedRatio = motion === 'SitUrban' ? 0 : 1;
              const sit = a.clips.find((g) => g.name === 'SitUrban');
              if (motion === 'SitUrban' && sit)
                sit.goToFrame((sit.from + sit.to) / 2);
              continue;
            }
          }
          const tier = simulationTier(distance);
          a.coarseTime += dt;
          if (tier === 'dormant') {
            a.brain = 'dormant';
            a.coarseTime = 0;
            continue;
          }
          if (tier === 'coarse' && a.coarseTime < 0.2) continue;
          const agentDt = Math.min(0.25, a.coarseTime);
          a.coarseTime = 0;
          a.timer += agentDt;
          if (a.plan) a.walker.dwell = residentDwell(a.plan, currentHour);
          const partner =
            a.socialWith === undefined
              ? undefined
              : actors.find((b) => b.id === a.socialWith);
          if (
            a.socialWith !== undefined &&
            (!partner ||
              Math.hypot(
                a.walker.x - partner.walker.x,
                a.walker.z - partner.walker.z,
              ) > 2.6 ||
              a.walker.wait <= 0)
          )
            a.socialWith = undefined;
          if (
            !a.seatId &&
            !a.socialWith &&
            a.walker.wait > 1 &&
            a.timer > 16 &&
            a.id !== 15
          ) {
            const other = actors.find(
              (b) =>
                b !== a &&
                b.id !== 15 &&
                !b.seatId &&
                b.socialWith === undefined &&
                b.walker.wait > 0.5 &&
                Math.hypot(a.walker.x - b.walker.x, a.walker.z - b.walker.z) >
                  0.9 &&
                Math.hypot(a.walker.x - b.walker.x, a.walker.z - b.walker.z) <
                  2.3,
            );
            if (other) {
              a.socialWith = other.id;
              other.socialWith = a.id;
              a.walker.wait = other.walker.wait = 5 + (a.id % 4);
              a.timer = other.timer = 0;
            }
          }
          const threat = cars.find((c) => {
            const dx = a.walker.x - c.state.x,
              dz = a.walker.z - c.state.z;
            const forward =
              (dx * Math.sin(c.state.yaw) + dz * Math.cos(c.state.yaw)) *
              Math.sign(c.state.speed);
            return (
              Math.abs(c.state.speed) > 1.2 &&
              forward > 0 &&
              forward < Math.max(4, Math.abs(c.state.speed) * 1.1) &&
              Math.abs(
                dx * Math.cos(c.state.yaw) - dz * Math.sin(c.state.yaw),
              ) < 1.65
            );
          });
          a.brain = residentState({
            distance,
            moving: a.walker.speed > 0.1,
            seated: !!a.seatId,
            social: a.socialWith !== undefined,
            signal: false,
            danger: !!threat && !a.seatId,
            conversation: false,
            playerNear: distance < 3,
          });
          if (a.seatId) {
            const seat = CITY_SEATS.find((s) => s.id === a.seatId)!;
            a.walker.x += (seat.x - a.walker.x) * (1 - Math.exp(-agentDt * 7));
            a.walker.z += (seat.z - a.walker.z) * (1 - Math.exp(-agentDt * 7));
            a.walker.yaw = seat.yaw;
            a.walker.speed = 0;
            if (a.timer > 18) {
              const exit = {
                x: seat.x + Math.sin(seat.yaw) * 1.25,
                z: seat.z + Math.cos(seat.yaw) * 1.25,
              };
              if (!occupiedFoot(exit.x, exit.z)) {
                seatClaims.release(seat.id, `npc-${a.id}`);
                a.standFrom = {
                  x: a.root.position.x,
                  y: a.root.position.y,
                  z: a.root.position.z,
                };
                a.seatId = undefined;
                a.walker.x = exit.x;
                a.walker.z = exit.z;
                a.walker.wait = 1;
                a.timer = 0;
              }
            }
          } else if (a.brain !== 'evading') {
            if (a.id !== 15 && a.walker.wait > 0.4 && a.timer > 14) {
              const seat = CITY_SEATS.find(
                (s) =>
                  Math.hypot(s.x - a.walker.x, s.z - a.walker.z) < 2.1 &&
                  !seatClaims.owner(s.id),
              );
              if (
                seat &&
                a.clips.some((g) => g.name === 'SitBench') &&
                seatClaims.claim(seat.id, `npc-${a.id}`)
              ) {
                a.seatId = seat.id;
                a.timer = 0;
              }
            }
            const target = a.route[a.walker.goal],
              len =
                Math.hypot(target.x - a.walker.x, target.z - a.walker.z) || 1;
            const next = {
              x: a.walker.x + ((target.x - a.walker.x) / len) * 0.6,
              z: a.walker.z + ((target.z - a.walker.z) / len) * 0.6,
            };
            // Hold at a curb on red; once crossing, finish rather than freezing
            // in the carriageway when the phase changes.
            const road = (p: Position2) => roadDistance(p.x, p.z);
            const waitSignal =
              road(a.walker) > 0.05 &&
              road(next) < 0.4 &&
              !crossingAllowed(clock, a.walker);
            if (waitSignal) {
              a.walker.speed = 0;
              a.brain = 'waiting';
            } else
              stepWalker(a.walker, a.route, agentDt, [
                player.position,
                ...actors.filter((b) => b !== a).map((b) => b.walker),
                ...cars
                  .filter((c) => !(a.id === 15 && c === ownedCar))
                  .map((c) => ({ ...c.state, radius: 2.2 })),
              ]);
          }
          // An approaching car elicits a lateral step/run onto free ground,
          // rather than stopping the driver's car metres from the person.
          if (!a.seatId) {
            if (threat) {
              const side =
                (a.walker.x - threat.state.x) * Math.cos(threat.state.yaw) -
                  (a.walker.z - threat.state.z) * Math.sin(threat.state.yaw) >=
                0
                  ? 1
                  : -1;
              const dx = Math.cos(threat.state.yaw) * side * dt * 2.6,
                dz = -Math.sin(threat.state.yaw) * side * dt * 2.6;
              const next = moveWithCollision(a.walker, dx, dz);
              a.walker.speed =
                Math.hypot(next.x - a.walker.x, next.z - a.walker.z) /
                Math.max(dt, 0.001);
              if (a.walker.speed > 0.1) a.walker.yaw = Math.atan2(dx, dz);
              a.walker.x = next.x;
              a.walker.z = next.z;
              a.walker.wait = 0.5;
            }
          }
          a.root.position.set(
            a.walker.x,
            groundHeight(a.walker.z, a.walker.x) +
              (a.seatId
                ? CITY_SEATS.find((s) => s.id === a.seatId)!.height - 0.55
                : 0),
            a.walker.z,
          );
          if (a.standFrom) {
            const t = Math.min(1, a.timer / 0.7),
              u = t * t * (3 - 2 * t),
              target = a.root.position.clone();
            a.root.position.set(
              a.standFrom.x + (target.x - a.standFrom.x) * u,
              a.standFrom.y + (target.y - a.standFrom.y) * u,
              a.standFrom.z + (target.z - a.standFrom.z) * u,
            );
            if (t === 1) a.standFrom = undefined;
          }
          const turn = Math.atan2(
            Math.sin(a.walker.yaw - a.root.rotation.y),
            Math.cos(a.walker.yaw - a.root.rotation.y),
          );
          a.root.rotation.y += turn * (1 - Math.exp(-dt * 9));
          // During a destination dwell, look toward the adjacent shop/garden
          // instead of frozen identical straight-ahead idles on every circuit.
          if (a.walker.wait > 0.4 && !a.seatId) {
            const look =
              a.brain === 'observing' &&
              clearWalkSegment(a.walker, player.position)
                ? Math.atan2(
                    player.position.x - a.walker.x,
                    player.position.z - a.walker.z,
                  )
                : a.walker.yaw + Math.sin(a.walker.goal * 1.7) * 0.65;
            const delta = Math.atan2(
              Math.sin(look - a.root.rotation.y),
              Math.cos(look - a.root.rotation.y),
            );
            a.root.rotation.y += delta * (1 - Math.exp(-dt * 2));
          }
          if (a.seatId)
            a.root.rotation.y = CITY_SEATS.find((s) => s.id === a.seatId)!.yaw;
          const social = actors.find((b) => b.id === a.socialWith);
          if (social && a.walker.wait > 0 && !a.seatId) {
            const yaw = Math.atan2(
              social.walker.x - a.walker.x,
              social.walker.z - a.walker.z,
            );
            const delta = Math.atan2(
              Math.sin(yaw - a.root.rotation.y),
              Math.cos(yaw - a.root.rotation.y),
            );
            a.root.rotation.y += delta * (1 - Math.exp(-dt * 3));
          }
          const checkingPhone =
            !!a.phone &&
            !a.seatId &&
            !a.socialWith &&
            a.walker.wait > 0.7 &&
            a.walker.speed < 0.1 &&
            (a.id + a.walker.goal) % 3 === 0;
          a.phone?.setEnabled(checkingPhone);
          const motion = checkingPhone
            ? 'Phone'
            : a.seatId
              ? 'SitBench'
              : a.walker.speed > 1.8
                ? 'Run'
                : a.walker.speed > 0.1
                  ? 'Walk'
                  : 'Idle';
          if (motion !== a.motion) {
            a.clips.find((g) => g.name === a.motion)?.stop();
            const next = a.clips.find((g) => g.name === motion);
            if (next) {
              next.enableBlending = true;
              next.start(true);
              if (motion === 'SitBench') next.goToFrame(next.from);
            }
            a.motion = motion;
          }
          for (const clip of a.clips)
            clip.speedRatio =
              distance > 110
                ? 0
                : motion === 'Run'
                  ? Math.max(0.2, a.walker.speed / 2.88)
                  : motion === 'Walk'
                    ? Math.max(0.1, a.walker.speed / 1.012)
                    : 1;
        }
      },
      diagnostics() {
        return {
          driving,
          commuter: {
            phase: journey.phase,
            elapsed: journey.elapsed,
            owner: COMMUTER_TRIP.owner,
            vehicle: COMMUTER_TRIP.car,
            parkingOwner:
              journey.parking.owner(COMMUTER_TRIP.destination) ?? null,
          },
          clock,
          unavailableOptionalResidents: [...unavailableOptionalResidents],
          hour: (10 + clock / 600) % 24,
          vehicles: cars.map((c, i) => ({
            ...c.state,
            traffic: c.traffic,
            role: c.role,
            aiGoal: c.ai.goal,
            aiTarget: c.ai.route[c.ai.goal],
            hasDriver: !!c.driver,
            waiting: c.ai.waiting,
            blockedFor: c.ai.blockedFor,
            driver: c.driver?.isEnabled() ?? false,
            visible: c.root.isEnabled(),
            occupied: driving && i === occupiedCar,
            model: i === 0 ? 'concept' : i % 2 ? 'touring-suv' : 'metro-hatch',
          })),
          pedestrians: actors.map((a) => ({
            ...a.walker,
            motion: a.motion,
            activity: a.seatId
              ? 'seated'
              : a.motion === 'Phone'
                ? 'phone'
                : a.socialWith !== undefined
                  ? 'social'
                  : a.walker.wait > 0
                    ? 'resting'
                    : a.activity,
            seat: a.seatId ?? null,
            id: a.id,
            identity: a.identity,
            state: a.brain,
            destination: a.route[a.walker.goal],
            tier: simulationTier(
              Math.hypot(
                a.walker.x - playerFocus.x,
                a.walker.z - playerFocus.z,
              ),
            ),
            visible: a.root.isEnabled(),
            appearance: a.appearance,
            district: a.plan?.district,
            socialWith: a.socialWith ?? null,
          })),
        };
      },
      dispose() {
        conversations.end();
        // Retire borrowers before the containers that own their shared materials.
        for (const a of actors) disposeActor(a);
        for (const c of cars) {
          c.root.dispose();
          c.driver?.dispose();
          c.driverClips?.forEach((g) => g.dispose());
        }
        carSmoke.stop();
        carSmoke.dispose();
        smokeTex.dispose();
        smokeAnchor.dispose();
        playerHeadlight.dispose();
        playerUnderglow.dispose();
        headlightMat.dispose();
        brakelightMat.dispose();
        underglowMat.dispose();
        policeRedOn.dispose();
        policeBlueOn.dispose();
        signal.removeEventListener('abort', releaseSources);
        releaseSources();
      },
    };
  } catch (error) {
    signal.removeEventListener('abort', releaseSources);
    releaseSources();
    throw error;
  }
}
