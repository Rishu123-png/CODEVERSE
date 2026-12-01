import { clearInteractionRay } from './interactionSight';
import { readPlayerIdentity } from './playerIdentity';
import { selectRayTarget, type InteractionContext } from './targeting';
import type { Interaction } from './interactions';
import { clearWalkSegment } from './sidewalks';
import { CITY_ARRIVAL, DriveObjective } from './driveObjective';
import { createCoastalLandscape } from './coastalLandscape';
import { createGameAudio } from './gameAudio';
import {
  checkpointSpawn,
  readCheckpoint,
  saveCheckpoint,
} from './explorationSave';
import { daylightAt } from './dayCycle';
import { loadingStage } from '../graphics/loadingProgress';
import { retireRemovedMeshReferences } from '../graphics/meshReferences';
import { loadStreamedAsset } from './streamedAsset';
import { gaitFrame, fadeWeight } from './characterAnimation';
import { createCityArt, createFrontageArt } from './cityArt';
import {
  createCharacterSystem,
  setCharacterHeadVisible,
} from './characterSystem';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { createTrafficInfrastructure } from './trafficInfrastructure';
import {
  CITY_SEATS,
  SeatReservations,
  PlayerSeating,
  InteractionRegistry,
} from './interactions';
import { DrivingCamera, DRIVING_VIEWS } from './drivingCamera';
import { PlayerVitals } from './vitals';
import { createWorldStreaming } from './worldStreaming';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { stepLocomotion, cameraVehicleBlockers } from './locomotion';
import { commitCameraPose } from './cameraPose';
import { createCityLife } from './cityLife';
import { CITY_TREES, WORLD_PARCELS, districtAt } from './cityLayout';
import * as B from './babylon';
import { StableCameraRig } from './stableCamera';
import { STREET_TREES, ACCENT_TREES } from './districtLayout';
import { canopyClearance, type CanopyVolume } from './cameraClearance';
import '@babylonjs/loaders/glTF';
import { checkAborted } from '../graphics/rendererPolicy';
import {
  SPAWN,
  moveWithCollision,
  groundHeight,
  nearEntrance,
} from './movement';

import { INITIAL_GAME_STATE, type GameState } from './state';
import { installRenderAudit } from '../graphics/renderAudit';
export async function createGame(
  scene: B.Scene,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
): Promise<() => void> {
  let disposed = false;
  let ownedDiagnostics: object | undefined;
  let overlayOpen = false;
  let opening = 'intro';
  try {
    if (localStorage.getItem('codeverse:visited')) opening = 'menu';
  } catch {
    /* Optional browser storage. */
  }
  let menuIsPause = false;
  let openingStarted = performance.now(),
    gameplayBlend = 1;
  let openingEnd = { x: 0, y: 10, z: 39 },
    openingTarget = { x: 0, y: 2, z: -3 };
  const keys = new Set<string>();
  const listeners: Array<() => void> = [];
  const on = (target: EventTarget, name: string, fn: EventListener) => {
    target.addEventListener(name, fn);
    listeners.push(() => target.removeEventListener(name, fn));
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    listeners.splice(0).forEach((f) => f());
    keys.clear();
    if (window.__CODEVERSE__ === ownedDiagnostics) delete window.__CODEVERSE__;
  };
  signal.addEventListener('abort', dispose, { once: true });
  listeners.push(() => signal.removeEventListener('abort', dispose));
  try {
    checkAborted(signal);
    scene.useRightHandedSystem = true;
    scene.clearColor = new B.Color4(0.57, 0.68, 0.76, 1);
    scene.fogMode = B.Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0011;
    scene.fogColor = new B.Color3(0.57, 0.68, 0.76);
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType =
      B.ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.05;
    scene.imageProcessingConfiguration.contrast = 1.05;
    const oldCamera = scene.activeCamera;
    const camera = new B.ArcRotateCamera(
      'third-person',
      Math.PI / 2,
      1.61,
      7.4,
      new B.Vector3(SPAWN.x, 1.6, SPAWN.z),
      scene,
    );
    scene.activeCamera = camera;
    oldCamera?.dispose();
    camera.fov = (68 * Math.PI) / 180;
    camera.minZ = 0.25;
    camera.maxZ = 900;
    camera.lowerRadiusLimit = 0.035;
    camera.upperRadiusLimit = null;
    camera.lowerBetaLimit = 0.5;
    camera.upperBetaLimit = 1.67;
    camera.wheelPrecision = 30;
    camera.panningSensibility = 0;
    camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
    // ArcRotate supplies projection/view only. No native inertia/zoom controller
    // is attached: the persistent rig below is the sole camera-state owner.
    camera.detachControl();
    const rig = new StableCameraRig();
    const drivingCamera = new DrivingCamera();
    let wasDriving = false;
    let drag: { id: number; x: number; y: number } | undefined;
    on(canvas, 'pointerdown', ((e: PointerEvent) => {
      if (e.button !== 0 || overlayOpen) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      canvas.focus();
      e.preventDefault();
    }) as EventListener);
    on(canvas, 'pointermove', ((e: PointerEvent) => {
      if (overlayOpen || !drag || drag.id !== e.pointerId) return;
      rig.drag(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }) as EventListener);
    const release = () => {
      drag = undefined;
    };
    on(canvas, 'pointerup', release);
    on(canvas, 'pointercancel', release);
    on(canvas, 'lostpointercapture', release);
    on(canvas, 'wheel', ((e: WheelEvent) => {
      e.preventDefault();
      if (!overlayOpen) rig.zoom(e.deltaY);
    }) as EventListener);
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'CodeVerse playable third-person world');
    const sky = new B.HemisphericLight(
      'daylight sky',
      new B.Vector3(0.1, 1, 0.3),
      scene,
    );
    sky.intensity = 0.48;
    sky.groundColor = new B.Color3(0.21, 0.23, 0.25);
    const sun = new B.DirectionalLight(
      'afternoon sun',
      new B.Vector3(-0.85, -1, -0.55),
      scene,
    );
    sun.position = new B.Vector3(36, 43, 25);
    sun.intensity = 1.65;
    sun.diffuse = new B.Color3(1, 0.94, 0.85);
    const shadow = new B.ShadowGenerator(2048, sun);
    shadow.usePercentageCloserFiltering = true;
    shadow.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
    shadow.bias = 0.001;
    shadow.normalBias = 0.035;
    // Keep a player-centred local sun footprint, not the distant skyline or
    // full district extent. Auto-fitting those huge batches caused visible acne.
    sun.autoUpdateExtends = false;
    sun.orthoLeft = -36;
    sun.orthoRight = 36;
    sun.orthoBottom = -36;
    sun.orthoTop = 36;
    sun.shadowOrthoScale = 0;
    sun.shadowMinZ = 0.1;
    sun.shadowMaxZ = 180;
    const shadowDirection = sun.direction.normalizeToNew();
    const shadowRight = B.Vector3.Cross(
      B.Vector3.Up(),
      shadowDirection,
    ).normalize();
    const shadowUp = B.Vector3.Cross(shadowDirection, shadowRight).normalize();
    // Original directionally consistent cloud sky: same radiance in background/reflections.
    const size = 128,
      faces = await Promise.all(
        Array.from({ length: 6 }, async (_, i) => {
          const response = await fetch(`/assets/world/sky-${i}.rgba`, {
            signal,
          });
          if (!response.ok)
            throw new Error(`Sky texture ${i} failed: ${response.status}`);
          return new Uint8Array(await response.arrayBuffer());
        }),
      );
    checkAborted(signal);
    const env = new B.RawCubeTexture(
      scene,
      faces,
      size,
      B.Constants.TEXTUREFORMAT_RGBA,
      B.Constants.TEXTURETYPE_UNSIGNED_BYTE,
      true,
      false,
      B.Texture.TRILINEAR_SAMPLINGMODE,
    );
    env.name = 'original procedural sky reflection';
    scene.environmentTexture = env;
    env.gammaSpace = true;
    const irradiance = new B.SphericalPolynomial();
    for (const coefficient of [irradiance.xx, irradiance.yy, irradiance.zz])
      coefficient.set(0.2, 0.255, 0.34);
    irradiance.y.set(0.035, 0.055, 0.085);
    env.sphericalPolynomial = irradiance;
    const daylight = await new Promise<B.CubeTexture>((resolve, reject) => {
      const texture = new B.CubeTexture('/assets/world/daylight.env', scene, {
        prefiltered: true,
        createPolynomials: true,
        onLoad: () => resolve(texture),
        onError: (message) =>
          reject(new Error(message || 'Daylight environment failed')),
      });
    });
    checkAborted(signal);
    daylight.name = 'Poly Haven pedestrian overpass CC0 daylight';
    scene.environmentTexture = daylight;
    scene.environmentIntensity = 0.8;
    const skyMaterial = new B.StandardMaterial(
      'original cloud sky background',
      scene,
    );
    skyMaterial.backFaceCulling = false;
    skyMaterial.disableLighting = true;
    skyMaterial.diffuseColor = B.Color3.Black();
    skyMaterial.specularColor = B.Color3.Black();
    skyMaterial.reflectionTexture = env.clone();
    skyMaterial.reflectionTexture.coordinatesMode = B.Texture.SKYBOX_MODE;
    skyMaterial.disableDepthWrite = true;
    const skyBox = B.MeshBuilder.CreateBox(
      'original cloud skybox',
      { size: 1200 },
      scene,
    );
    skyBox.material = skyMaterial;
    skyBox.isPickable = false;
    skyBox.infiniteDistance = true;
    skyBox.applyFog = false;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 110;

    const material = (name: string, color: string, rough = 0.8, metal = 0) => {
      const m = new B.PBRMaterial(name, scene);
      m.albedoColor = B.Color3.FromHexString(color);
      m.roughness = rough;
      m.metallic = metal;
      return m;
    };
    const accent = material('CodeVerse blue', '#146ddd', 0.4, 0.25);
    accent.emissiveColor = new B.Color3(0.01, 0.12, 0.5);
    function box(
      name: string,
      center: number[],
      dims: number[],
      mat: B.Material,
    ) {
      const m = B.MeshBuilder.CreateBox(
        name,
        { width: dims[0], height: dims[1], depth: dims[2] },
        scene,
      );
      m.position.set(center[0], center[1], center[2]);
      m.material = mat;
      m.receiveShadows = true;
      shadow.addShadowCaster(m);
      return m;
    }
    const load = async (file: string) => {
      loadingStage('Loading ' + file);
      const container = await loadStreamedAsset(
        '/assets/world/' + file,
        scene,
        signal,
      );
      if (signal.aborted || disposed) {
        container.dispose();
        checkAborted(signal);
        throw new Error('Scene loading cancelled');
      }
      container.addAllToScene();
      return container;
    };
    const renovation = await load('city.glb');
    const coastal = createCoastalLandscape(scene, shadow);
    listeners.push(() => coastal.dispose());
    const audio = createGameAudio();
    listeners.push(() => audio.dispose());
    let footstepDistance = 0;
    for (const m of renovation.meshes) {
      m.freezeWorldMatrix();
      m.receiveShadows = true;
      const landscape = m.name.includes('landscape context');
      m.isPickable =
        !landscape &&
        !/paving|stone units|wearing course|road|carriageway|sidewalk|coursing|substrate|landform/.test(
          m.name,
        );
      const contextOrGround =
        /^(context |contoured |aggregate road|continuous road|north sidewalk|south sidewalk|approach stone|limestone paving|pedestrian crossing|city aggregate carriageway|city sawn sidewalk|city distant landform|market parking pad|River Gardens raised lawn)/.test(
          m.name,
        );
      if (m.getTotalVertices() && !landscape && !contextOrGround)
        shadow.addShadowCaster(m);
    }
    const streamedCasters = new Set<AbstractMesh>();
    const streaming = await createWorldStreaming(
      scene,
      signal,
      (container) => {
        for (const m of container.meshes) {
          m.freezeWorldMatrix();
          m.receiveShadows = true;
          m.isPickable = m.getTotalVertices() > 0;
          if (m.material instanceof B.PBRMaterial && m.material.alpha < 1) {
            m.material.indexOfRefraction = 1.5;
            m.material.useRadianceOverAlpha = true;
            m.material.useSpecularOverAlpha = true;
          } else if (m.getTotalVertices()) {
            shadow.addShadowCaster(m);
            streamedCasters.add(m);
          }
        }
      },
      (container) => {
        for (const m of container.meshes) {
          shadow.removeShadowCaster(m);
          streamedCasters.delete(m);
        }
      },
    );
    listeners.push(() => streaming.dispose());
    await streaming.prime(SPAWN);
    scene.metadata = {
      ...scene.metadata,
      streaming: streaming.diagnostics,
      inspectDistrict: new URLSearchParams(window.location.search).has(
        'renderAudit',
      )
        ? streaming.prime
        : undefined,
    };
    function textPlane(
      name: string,
      text: string,
      width: number,
      height: number,
      position: B.Vector3,
      fontSize: number,
      color = '#e8f2ff',
    ) {
      const texture = new B.DynamicTexture(
        name,
        { width: text.length === 1 ? 256 : 2048, height: 256 },
        scene,
        false,
      );
      texture.hasAlpha = true;
      const context = texture.getContext();
      context.clearRect(0, 0, text.length === 1 ? 256 : 2048, 256);
      texture.drawText(
        text,
        null,
        205,
        `600 ${Math.min(230, fontSize * 3)}px sans-serif`,
        color,
        'transparent',
        true,
        true,
      );
      const m = new B.StandardMaterial(name, scene);
      m.diffuseTexture = texture;
      m.emissiveTexture = texture;
      m.useAlphaFromDiffuseTexture = true;
      m.backFaceCulling = false;
      m.disableLighting = true;
      const plane = B.MeshBuilder.CreatePlane(
        name,
        { width, height, sideOrientation: B.Mesh.DOUBLESIDE },
        scene,
      );
      plane.position.copyFrom(position);
      plane.material = m;
      plane.rotation.y = 0;
      plane.isPickable = false;
      return plane;
    }
    textPlane(
      'original CodeVerse wordmark',
      'CODEVERSE',
      7.7,
      0.97,
      new B.Vector3(0, 11.65, 1.37),
      94,
    );
    textPlane(
      'learning city sign',
      'LEARNING CITY',
      6.4,
      0.5,
      new B.Vector3(0, 10.65, 1.37),
      48,
      '#62baff',
    );
    textPlane(
      'entrance wayfinding',
      'CENTRAL PLAZA  /  WELCOME',
      5.8,
      0.38,
      new B.Vector3(0, 3.72, 0.16),
      58,
      '#e1d7bd',
    );
    box('entry left accent', [-4.25, 1.8, 0.18], [0.035, 3.5, 0.08], accent);
    box('entry right accent', [4.25, 1.8, 0.18], [0.035, 3.5, 0.08], accent);
    for (const x of [-4.25, 4.25])
      box('front plaza inlay ' + x, [x, 0.008, 6], [0.055, 0.012, 9], accent);
    // New authored dense canopies; shared meshes/materials and true cutout foliage.
    const crowns: CanopyVolume[] = [];
    const plantedRoots: {
      root: B.TransformNode;
      x: number;
      z: number;
      range: number;
    }[] = [];
    const plantingAssets = new Map<string, Awaited<ReturnType<typeof load>>>();
    let plantingCopyId = 0;
    async function planting(file: string, placements: number[][]) {
      if (!placements.length) return;
      const reused = plantingAssets.has(file);
      const container = plantingAssets.get(file) ?? (await load(file));
      plantingAssets.set(file, container);
      for (const mesh of container.meshes)
        if (mesh.name.startsWith('leaves') && mesh instanceof B.Mesh) {
          mesh.registerInstancedBuffer('instanceColor', 4);
          mesh.instancedBuffers.instanceColor = new B.Color4(1, 1, 1, 1);
        }
      const place = (roots: B.TransformNode[], p: number[]) => {
        for (const root of roots) {
          root.position.set(p[0], p[1], p[2]);
          root.scaling.set(p[3], p[3] * (p[5] ?? 1), p[3]);
          root.rotation.y = p[4] ?? 0;
          root.computeWorldMatrix(true);
          const seed = Math.abs(Math.round(p[0] * 13 + p[2] * 7)) % 5;
          for (const leaf of root
            .getChildMeshes()
            .filter((m) => m.name.startsWith('leaves'))) {
            const mesh = leaf as B.Mesh;
            if (mesh.instancedBuffers)
              mesh.instancedBuffers.instanceColor = new B.Color4(
                0.79 + seed * 0.045,
                0.9 + seed * 0.02,
                0.76 + seed * 0.045,
                1,
              );
          }
          plantedRoots.push({
            root,
            x: p[0],
            z: p[2],
            range: file.includes('underplanting') ? 135 : 310,
          });
          if (!file.includes('underplanting')) {
            // Broad-phase leaf crowns alone miss the narrow lower trunk.
            // Analytic trunk clearance keeps orbit rays out of bark without
            // triangle-picking every instanced botanical mesh.
            crowns.push({
              center: new B.Vector3(p[0], p[1] + 2 * p[3], p[2]),
              radius: new B.Vector3(0.25 * p[3], 2.25 * p[3], 0.25 * p[3]),
            });
            for (const leaf of root
              .getChildMeshes()
              .filter((m) => m.name.startsWith('leaves'))) {
              leaf.computeWorldMatrix(true);
              const bounds = leaf.getBoundingInfo().boundingBox;
              const center = bounds.minimumWorld
                .add(bounds.maximumWorld)
                .scale(0.5);
              const radius = bounds.maximumWorld
                .subtract(bounds.minimumWorld)
                .scale(0.5);
              crowns.push({ center, radius });
            }
          }
        }
      };
      if (!reused)
        place(container.rootNodes as B.TransformNode[], placements[0]);
      for (let i = reused ? 0 : 1; i < placements.length; i++) {
        const copyId = plantingCopyId++;
        const copy = container.instantiateModelsToScene(
          (n) => n + '-' + file + '-' + copyId,
          false,
          { doNotInstantiate: false },
        );
        place(copy.rootNodes as B.TransformNode[], placements[i]);
      }
      for (const m of scene.meshes)
        if (m.material && container.materials.includes(m.material)) {
          m.isPickable = false;
          m.receiveShadows = true;
          shadow.addShadowCaster(m);
        }
      for (const m of container.materials)
        if (m instanceof B.PBRMaterial) m.twoSidedLighting = true;
    }
    await planting('canopy.glb', [
      [-17.5, 0.55, 3, 1, 0.4],
      [17.5, 0.55, 3, 1.05, 2.4],
      [-22, 0.55, -12, 0.8, 1.3],
      [22, 0.55, -12, 0.85, 3.2],
      [-22, 0.55, 9, 0.8, 4.8],
      [22, 0.55, 9, 0.82, 0.5],
      ...ACCENT_TREES.slice(0, 10).map(([x, z], i) => [
        x,
        0,
        z,
        0.9 + (i % 3) * 0.1,
        i * 1.7,
      ]),
      ...STREET_TREES.filter((_, i) => i % 2 === 0).map(([x, z], i) => [
        x,
        0.08,
        z,
        0.85 + (i % 3) * 0.09,
        i * 1.71,
      ]),
    ]);
    await planting('oak.glb', [
      [-22, 0.55, -4, 0.93, 1.7],
      [22, 0.55, -4, 0.95, 3.8],
      ...ACCENT_TREES.slice(10).map(([x, z], i) => [x, 0, z, 0.95, i * 2.1]),
      ...STREET_TREES.filter((_, i) => i % 2 === 1).map(([x, z], i) => [
        x,
        0.08,
        z,
        0.82 + (i % 3) * 0.08,
        i * 2.1,
      ]),
    ]);
    await planting('blossom.glb', [[12, 0.55, 8.5, 0.95, 2]]);
    const low: number[][] = [];
    for (const [x, z] of [
      [-17.5, 3],
      [17.5, 3],
      [12, 8.5],
      [-22, -12],
      [22, -12],
      [-22, -4],
      [22, -4],
      [-22, 9],
      [22, 9],
    ])
      for (let i = 0; i < 3; i++)
        low.push([
          x + Math.cos(i * 2.1) * 0.7,
          0.55,
          z + Math.sin(i * 2.1) * 0.7,
          0.48 + (i % 2) * 0.13,
          i * 1.8,
        ]);
    for (const side of [-1, 1])
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < 8; col++) {
          const jitter = Math.sin(row * 37 + col * 13 + side * 7);
          low.push([
            side * (5.0 + col * 0.86) + jitter * 0.18,
            0.27,
            14.4 + row * 1.02 + Math.cos(col * 31 + row) * 0.2,
            0.72 + (jitter + 1) * 0.17,
            row * 1.7 + col * 0.8,
          ]);
        }
    low.push(
      ...WORLD_PARCELS.flatMap((p) =>
        [-1, 1].map((side) => [
          p.x + side * 3.1,
          0.61,
          p.z + p.d / 2 + 1.7,
          0.38,
          side * 1.7,
        ]),
      ),
    );
    await planting('underplanting.glb', low);
    for (const mat of scene.materials)
      if (
        mat instanceof B.PBRMaterial &&
        mat.name === 'River Gardens physical water'
      ) {
        mat.indexOfRefraction = 1.333;
        mat.clearCoat.isEnabled = true;
        mat.clearCoat.roughness = 0.12;
      }
    await planting(
      'oak.glb',
      CITY_TREES.filter((_, i) => i % 3 !== 0),
    );
    await planting(
      'canopy.glb',
      CITY_TREES.filter((_, i) => i % 3 === 0),
    );
    for (const p of WORLD_PARCELS.filter(
      (p) =>
        p.style !== 'terrace' &&
        p.style !== 'gable' &&
        !p.family &&
        !p.variant &&
        p.style !== 'park',
    )) {
      const sign = textPlane(
        p.id + ' entrance lettering',
        p.id.toUpperCase(),
        Math.min(p.w - 2, 9),
        0.45,
        new B.Vector3(p.x, 3.7, p.z + p.d / 2 + 0.8),
        48,
        '#e0d8c4',
      );
      sign.rotation.y = 0;
    }
    let player: Pick<
      AssetContainer,
      'rootNodes' | 'meshes' | 'animationGroups'
    >;
    const hero = await load('hero.glb');
    player = hero;
    // Clone NPCs while asset-container roots are still parentless. Babylon's
    // instantiateModelsToScene traverses only parentless container roots; once
    // parented to player-controller it would silently produce empty male NPCs.
    const claims = new SeatReservations(),
      seating = new PlayerSeating(claims),
      interactions = new InteractionRegistry();
    loadingStage('Preparing resident rigs and vehicles');
    const life = await createCityLife(scene, hero, shadow, signal, claims);
    listeners.push(() => life.dispose());
    const roadSignals = createTrafficInfrastructure(scene);
    listeners.push(() => roadSignals.dispose());
    const playerRoot = new B.TransformNode('player-controller', scene);
    for (const n of [...player.rootNodes]) n.parent = playerRoot;
    playerRoot.position.set(SPAWN.x, 0, SPAWN.z);
    playerRoot.rotation.y = Math.PI;
    const driveObjective = new DriveObjective();
    const arrivalRing = B.MeshBuilder.CreateTorus(
      'orientation drive / actual River Gardens arrival',
      { diameter: 12, thickness: 0.045, tessellation: 32 },
      scene,
    );
    arrivalRing.position.set(CITY_ARRIVAL.x, 0.025, CITY_ARRIVAL.z);
    arrivalRing.isPickable = false;
    const arrivalMaterial = new B.StandardMaterial(
      'orientation arrival guidance',
      scene,
    );
    arrivalMaterial.disableLighting = true;
    arrivalMaterial.emissiveColor = new B.Color3(0.7, 0.5, 0.22);
    arrivalRing.material = arrivalMaterial;
    arrivalRing.setEnabled(false);
    arrivalRing.freezeWorldMatrix();
    listeners.push(() => {
      arrivalRing.dispose();
      arrivalMaterial.dispose();
    });

    let selectedAction: string | null = null;
    let cycledAction: string | null = null;
    let lastContext = '';
    interactions.register(() =>
      life.driving || seating.active
        ? []
        : life.residentInteractions(playerRoot.position).map((action) => ({
            ...action,
            perform: () => {
              if (action.perform()) {
                state.interacting = true;
                keys.clear();
                publish();
              }
            },
          })),
    );
    interactions.register(() =>
      life.driving || seating.active
        ? []
        : CITY_SEATS.map((seat) => {
            const owner = claims.owner(seat.id),
              dx = playerRoot.position.x - seat.x,
              dz = playerRoot.position.z - seat.z;
            const behind =
              dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw) < -0.4;
            return {
              id: seat.id,
              kind: 'seat' as const,
              hint: 'Approach the front · E to sit',
              directional: true,
              position: seat,
              radius: 2.1,
              priority: 4,
              label: 'Sit',
              disabled: owner
                ? 'Seat occupied'
                : behind
                  ? 'Approach the front of the bench'
                  : !clearWalkSegment(playerRoot.position, {
                        x: seat.x + Math.sin(seat.yaw) * 1.1,
                        z: seat.z + Math.cos(seat.yaw) * 1.1,
                      })
                    ? 'Approach from a clear path'
                    : undefined,
              perform: () => {
                seating.enter(seat, playerRoot.position, playerRoot.rotation.y);
              },
            };
          }),
    );
    interactions.register(() => {
      if (seating.active)
        return [
          {
            id: 'stand',
            mode: 'seated' as const,
            kind: 'seat',
            position: playerRoot.position,
            radius: 1,
            priority: 10,
            label: 'Stand up',
            disabled:
              seating.phase !== 'seated'
                ? 'Please wait'
                : seating.standTarget((p) => life.blocks(p))
                  ? undefined
                  : 'Stand area obstructed',
            hint: 'E to stand when the exit is clear',
            perform: () => seating.stand((p) => life.blocks(p)),
          },
        ];
      if (life.driving)
        return [
          {
            id: 'exit-vehicle',
            mode: 'vehicle' as const,
            kind: 'vehicle',
            position: playerRoot.position,
            radius: 1,
            priority: 10,
            label: 'Exit vehicle',
            disabled: life.exitUnavailable(),
            hint: 'Stop in a clear space · E to exit',
            perform: () => life.interact(playerRoot),
          },
        ];
      return life
        .availableVehicles(playerRoot.position)
        .filter(
          (car) =>
            Math.hypot(
              car.x - playerRoot.position.x,
              car.z - playerRoot.position.z,
            ) < 4.4,
        )
        .map((car) => ({
          id: 'vehicle-' + car.id,
          kind: 'vehicle' as const,
          position: car,
          radius: 4.4,
          priority: 2,
          label: 'Enter ' + car.label,
          disabled: life.entryUnavailable(playerRoot.position, car.id),
          hint: 'Driver seat · E to enter',
          perform: () => life.interact(playerRoot, car.id),
        }));
    });
    const forward = () => ({
      x: Math.sin(playerRoot.rotation.y),
      z: Math.cos(playerRoot.rotation.y),
    });
    // Cache only this update's scalar visibility decisions, never entities/meshes.
    const visibility = new Map<string, boolean>();
    const anchor = (i: Interaction) =>
      new B.Vector3(
        i.position.x,
        groundHeight(i.position.z, i.position.x) +
          (i.targetHeight ?? (i.kind === 'resident' ? 1.4 : 1)),
        i.position.z,
      );
    const interactionContext = (): InteractionContext => ({
      mode: life.driving ? 'vehicle' : seating.active ? 'seated' : 'on-foot',
      visible: (i) => {
        if (i.mode === 'vehicle' || i.mode === 'seated') return true;
        const to = anchor(i);
        const key = `${i.id}:${to.x}:${to.z}:${playerRoot.position.x}:${playerRoot.position.z}`;
        let clear = visibility.get(key);
        if (clear === undefined) {
          const eye = playerRoot.position.add(new B.Vector3(0, 1.5, 0));
          clear =
            clearInteractionRay(scene, eye, to) &&
            clearInteractionRay(scene, camera.position, to);
          visibility.set(key, clear);
        }
        return clear;
      },
    });
    let aimedTarget: string | null = null,
      lastAimed: string | null = null;
    const contextualActions = () =>
      state.health > 0 &&
      !state.interacting &&
      !overlayOpen &&
      !state.paused &&
      opening === 'playing'
        ? interactions.available(
            playerRoot.position,
            forward(),
            interactionContext(),
          )
        : [];
    const currentAction = () => {
      const choices = contextualActions();
      const aimed =
        !life.driving && !seating.active
          ? selectRayTarget(choices, camera.getForwardRay(30), anchor)
          : undefined;
      aimedTarget = aimed?.id ?? null;
      // Camera spring/automatic framing must not overwrite explicit Q intent.
      // Release the latch only on unavailable targets or deliberate movement/drag.
      if (cycledAction && !choices.some((i) => i.id === cycledAction))
        cycledAction = null;
      if (!cycledAction && aimedTarget && aimedTarget !== lastAimed)
        selectedAction = aimedTarget;
      lastAimed = aimedTarget;
      if (!choices.some((i) => i.id === selectedAction))
        selectedAction = choices[0]?.id ?? null;
      return choices.find((i) => i.id === selectedAction);
    };
    const useAction = (id?: string) => {
      if (
        overlayOpen ||
        opening !== 'playing' ||
        state.paused ||
        state.interacting ||
        state.health <= 0
      )
        return;
      // Dispatch the displayed identity, never the next nearest candidate.
      // Revalidation may reject a departed target; it must not silently execute
      // another action before React has shown the changed prompt.
      visibility.clear();
      interactions.trigger(
        id ?? state.selectedAction ?? '',
        playerRoot.position,
        forward(),
        interactionContext(),
      );
      keys.clear();
      publish();
    };
    on(window, 'codeverse:action', ((e: CustomEvent<string>) =>
      useAction(e.detail)) as EventListener);
    on(window, 'codeverse:objective-start', () => {
      if (opening === 'playing' && !state.interacting) {
        driveObjective.start();
        publish();
      }
    });
    interactions.register(() =>
      [
        {
          id: 'plaza-information',
          kind: 'location' as const,
          hint: 'Welcome and place information',
          position: { x: 0, z: 1.8 },
          radius: 18,
          priority: 0,
          label: 'Discover CodeVerse',
          disabled: !nearEntrance(playerRoot.position) ? '' : undefined,
          perform: () => {
            if (nearEntrance(playerRoot.position)) state.interacting = true;
          },
        },
      ].filter(
        () =>
          !life.driving && !seating.active && nearEntrance(playerRoot.position),
      ),
    );

    for (const m of player.meshes) {
      shadow.addShadowCaster(m);
      m.receiveShadows = true;
      m.isPickable = false;
    }
    let clips = Object.fromEntries(
      player.animationGroups.map((g) => [g.name, g]),
    );
    Object.values(clips).forEach((g) => {
      g.stop();
      g.enableBlending = true;
      g.blendingSpeed = 0.1;
    });
    let active = 'Idle';
    let fading: (typeof clips)[string] | undefined;
    let fadeElapsed = 0.16;
    // Begin in the sampled idle pose, not a blend from the exported bind pose.
    // Subsequent idle/walk/run changes retain the existing blending policy.
    if (clips.Idle) {
      clips.Idle.enableBlending = false;
      clips.Idle.start(true);
      clips.Idle.goToFrame(clips.Idle.from);
      clips.Idle.enableBlending = true;
    }
    const characters = createCharacterSystem(
      scene,
      canvas,
      signal,
      life.characterSource,
      playerRoot,
      hero,
      shadow,
      (next) => {
        player = next;
        clips = Object.fromEntries(
          next.animationGroups.map((g) => [g.name, g]),
        );
        active = '';
        fading = undefined;
        fadeElapsed = 0.16;
      },
    );
    // Borrowed avatar materials must outlive every active/preview copy.
    listeners.unshift(() => characters.dispose());
    await characters.restore();
    listeners.push(createCityArt(scene));
    const frontage = createFrontageArt(scene);
    listeners.push(() => frontage.dispose());
    for (const mesh of frontage.meshes) shadow.addShadowCaster(mesh);
    // Spatially limit expensive shadow work while retaining distant skyline geometry.
    const staticCasters = new Set(shadow.getShadowMap()?.renderList ?? []);
    let shadowTick = 1;
    const glazing = scene.materials.filter(
      (m) =>
        m instanceof B.PBRMaterial && /neutral low iron glazing/.test(m.name),
    ) as B.PBRMaterial[];
    const probe = new B.ReflectionProbe(
      'actual plaza facade reflection',
      256,
      scene,
      true,
      true,
      true,
    );
    listeners.push(
      retireRemovedMeshReferences(scene, staticCasters, () => [
        probe.renderList,
      ]),
    );
    probe.position.set(0, 4.5, 3);
    probe.renderList = scene.meshes.filter(
      (m) =>
        m.isEnabled() &&
        !player.meshes.includes(m) &&
        !glazing.includes(m.material as B.PBRMaterial),
    );
    probe.refreshRate = 0;
    probe.cubeTexture.sphericalPolynomial = daylight.sphericalPolynomial;
    for (const m of glazing) {
      m.metallic = 0;
      m.indexOfRefraction = 1.52;
      m.useRadianceOverAlpha = true;
      m.useSpecularOverAlpha = true;
      m.reflectionTexture = probe.cubeTexture;
      for (const mesh of scene.meshes)
        if (mesh.material === m) shadow.removeShadowCaster(mesh);
    }
    const ao = new B.SSAO2RenderingPipeline(
      'plaza contact occlusion',
      scene,
      { ssaoRatio: 0.5, blurRatio: 1 },
      [camera],
      true,
    );
    ao.radius = 0.65;
    ao.totalStrength = 0.65;
    ao.base = 0.8;
    ao.samples = 16;
    // Canvas AA does not survive offscreen postprocessing. Multisample the
    // original scene colour too, then FXAA the final image. Owner shake review
    // is still required: spatial AA is not a camera-stability acceptance claim.
    ao.textureSamples = Math.min(4, scene.getEngine().getCaps().maxMSAASamples);
    ao.bilateralSoften = 1.0;
    ao.bilateralTolerance = 0.15;
    ao.expensiveBlur = true;
    const fxaa = new B.FxaaPostProcess('final edge antialiasing', 1, camera);
    listeners.push(() => fxaa.dispose());
    listeners.push(
      () => ao.dispose(),
      () => probe.dispose(),
    );
    const ring = B.MeshBuilder.CreateTorus(
      'entrance information marker',
      { diameter: 1.1, thickness: 0.035, tessellation: 48 },
      scene,
    );
    ring.position.set(0, 0.035, 1.8);
    ring.material = accent;
    ring.isPickable = false;
    textPlane(
      'information marker glyph',
      'i',
      0.3,
      0.4,
      new B.Vector3(0, 1.65, 1.8),
      170,
      '#80c6ff',
    );
    const vitals = new PlayerVitals();
    let playerIdentity = readPlayerIdentity();
    let plantingTick = 1;
    let state: GameState = { ...INITIAL_GAME_STATE },
      phase = 0,
      lastNotify = 0,
      locomotion = { vx: 0, vz: 0 };
    const publish = () => {
      // Overlay/menu transitions publish without a simulation frame. Restore
      // the displayed action identity at that same boundary, so immediate E
      // after Continue can use the prompt without nearest-target dispatch.
      visibility.clear();
      const action = currentAction();
      state = {
        ...state,
        playerIdentity,
        driving: life.driving,
        cameraView: life.driving
          ? DRIVING_VIEWS[drivingCamera.mode]
          : 'On foot',
        motion: life.driving
          ? 'Driving'
          : state.motion === 'Driving'
            ? 'Idle'
            : state.motion,
        speed: life.driving
          ? Math.abs(life.vehicle.speed)
          : state.driving
            ? 0
            : state.speed,
        nearVehicle: !life.driving && life.nearby(playerRoot.position),
        availableVehicle: life.driving
          ? null
          : (life.availableVehicles(playerRoot.position)[0] ?? null),
        seated: seating.active,
        interactionMode: life.driving
          ? 'vehicle'
          : seating.active
            ? 'seated'
            : 'on-foot',
        aimedTarget,
        selectedAction,
        interactionLabel: action?.label ?? null,
        interactionDisabled: action?.disabled ?? null,
        actions: contextualActions().map(({ id, label, disabled, hint }) => ({
          id,
          label,
          disabled,
          hint,
        })),
      };
      window.dispatchEvent(
        new CustomEvent<GameState>('codeverse:state', { detail: { ...state } }),
      );
    };
    const reset = () => {
      life.endConversation();
      cycledAction = null;
      seating.reset();
      life.reset(playerRoot);
      vitals.reset();
      playerRoot.position.set(SPAWN.x, 0, SPAWN.z);
      playerRoot.rotation.y = Math.PI;
      locomotion = { vx: 0, vz: 0 };
      state = { ...INITIAL_GAME_STATE };
      saveCheckpoint(SPAWN.x, SPAWN.z, Math.PI);
      rig.reset(playerRoot.position);
      camera.setTarget(new B.Vector3(SPAWN.x, 1.6, SPAWN.z), false, true, true);
      camera.alpha = rig.yaw.value;
      camera.beta = rig.pitch.value;
      camera.radius = rig.arm.value;
      // Commit pose before camera.update/shadows/SSAO consume it, in this same frame.
      camera.getViewMatrix(true);
      keys.clear();
      publish();
    };
    const checkpoint = checkpointSpawn(readCheckpoint(), (p) => life.blocks(p));
    playerRoot.position.set(
      checkpoint.x,
      groundHeight(checkpoint.z, checkpoint.x),
      checkpoint.z,
    );
    playerRoot.rotation.y = checkpoint.heading;
    state.x = checkpoint.x;
    state.z = checkpoint.z;
    state.heading = checkpoint.heading;
    rig.reset(playerRoot.position);
    let saveElapsed = 0,
      lightElapsed = 1;
    const saveExploration = () => {
      if (
        !life.driving &&
        !seating.active &&
        !state.interacting &&
        state.health > 0
      )
        saveCheckpoint(
          playerRoot.position.x,
          playerRoot.position.z,
          playerRoot.rotation.y,
        );
    };
    on(window, 'pagehide', saveExploration);
    on(window, 'codeverse:conversation-action', ((e: CustomEvent<string>) => {
      if (!state.interacting) return;
      state.interacting = life.conversationAction(
        e.detail,
        playerRoot.position,
      );
      keys.clear();
      publish();
    }) as EventListener);
    on(canvas, 'pointerdown', () => canvas.focus());
    let clickStart: { x: number; y: number; moved: boolean } | undefined;
    on(canvas, 'pointerdown', ((e: PointerEvent) => {
      clickStart =
        e.button === 0
          ? { x: e.clientX, y: e.clientY, moved: false }
          : undefined;
    }) as EventListener);
    on(canvas, 'pointermove', ((e: PointerEvent) => {
      if (
        clickStart &&
        Math.hypot(e.clientX - clickStart.x, e.clientY - clickStart.y) > 4
      ) {
        clickStart.moved = true;
        cycledAction = null;
      }
    }) as EventListener);
    on(canvas, 'pointercancel', () => {
      clickStart = undefined;
    });
    on(window, 'blur', () => {
      clickStart = undefined;
    });
    on(canvas, 'pointerup', ((e: PointerEvent) => {
      const start = clickStart;
      clickStart = undefined;
      if (
        !start ||
        start.moved ||
        life.driving ||
        seating.active ||
        Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4
      )
        return;
      visibility.clear();
      const choices = contextualActions();
      const aimed = selectRayTarget(choices, camera.getForwardRay(30), anchor);
      if (aimed) useAction(aimed.id);
    }) as EventListener);

    on(window, 'blur', () => {
      keys.clear();
      state.paused = true;
      publish();
    });
    on(document, 'visibilitychange', () => {
      keys.clear();
      if (document.hidden) {
        state.paused = true;
        publish();
      }
    });
    on(window, 'codeverse:opening', ((e: CustomEvent<string>) => {
      const previous = opening;
      opening = e.detail;
      if (opening === 'menu' && previous === 'playing') {
        life.endConversation();
        state.interacting = false;
        saveExploration();
        menuIsPause = true;
        openingEnd = {
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
        };
        openingTarget = {
          x: camera.target.x,
          y: camera.target.y,
          z: camera.target.z,
        };
      }
      if (opening === 'intro') menuIsPause = false;
      keys.clear();
      if (opening === 'intro') openingStarted = performance.now();
      if (opening === 'playing' && previous !== 'playing') {
        openingEnd = {
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
        };
        openingTarget = {
          x: camera.target.x,
          y: camera.target.y,
          z: camera.target.z,
        };
        gameplayBlend = 0;
      }
      publish();
    }) as EventListener);
    on(window, 'codeverse:exposure', ((e: CustomEvent<number>) => {
      if (Number.isFinite(e.detail))
        scene.imageProcessingConfiguration.exposure = Math.max(
          0.75,
          Math.min(1.3, e.detail),
        );
    }) as EventListener);
    on(window, 'codeverse:overlay', ((e: CustomEvent<boolean>) => {
      // React may re-publish an unchanged overlay state after a synchronous
      // menu close. Do not erase a movement key pressed just after resuming.
      if (overlayOpen === e.detail) return;
      overlayOpen = e.detail;
      keys.clear();
      drag = undefined;
      locomotion.vx = locomotion.vz = 0;
      if (!overlayOpen) canvas.focus();
      publish();
    }) as EventListener);
    on(window, 'keydown', ((event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (overlayOpen || event.defaultPrevented) return;
      const key = event.key.toLowerCase();
      if (/^(w|a|s|d|arrowup|arrowdown|arrowleft|arrowright)$/.test(key))
        cycledAction = null;
      if (
        [
          'w',
          'a',
          's',
          'd',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
          ' ',
          'shift',
          'e',
          'q',
          'escape',
          'r',
          'v',
        ].includes(key)
      )
        event.preventDefault();
      if (!event.repeat) {
        if (key === 'r') reset();
        if (key === 'v' && life.driving && !state.paused) drivingCamera.cycle();
        if (key === 'escape') {
          if (state.interacting) {
            life.endConversation();
            state.interacting = false;
          } else state.paused = !state.paused;
          keys.clear();
          publish();
        }
        if (key === 'q' && !state.paused && !state.interacting) {
          const choices = contextualActions(),
            i = choices.findIndex((a) => a.id === selectedAction);
          selectedAction = choices[(i + 1) % choices.length]?.id ?? null;
          cycledAction = selectedAction;
          state = {
            ...state,
            selectedAction,
            actions: choices.map(({ id, label, disabled, hint }) => ({
              id,
              label,
              disabled,
              hint,
            })),
          };
          publish();
        }
        if (key === 'e' && !state.paused && state.health > 0) {
          if (state.interacting) {
            life.endConversation();
            state.interacting = false;
          } else useAction();
          publish();
        }
      }
      keys.add(key);
    }) as EventListener);
    on(window, 'keyup', ((e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    }) as EventListener);
    on(window, 'codeverse:resume', () => {
      state.paused = false;
      state.interacting = false;
      keys.clear();
      canvas.focus();
      publish();
    });
    on(window, 'codeverse:reset', reset);
    on(window, 'codeverse:player-identity', () => {
      playerIdentity = readPlayerIdentity();
      publish();
    });
    on(window, 'codeverse:dismiss', () => {
      life.endConversation();
      state.interacting = false;
      keys.clear();
      canvas.focus();
      publish();
    });
    const update = () => {
      if (disposed) return;
      visibility.clear();
      const rawDt = scene.getEngine().getDeltaTime() / 1000;
      const dt = Math.min(rawDt, 0.05);
      // Babylon's skeleton timeline otherwise uses wall time while movement and
      // camera use capped simulation time, producing foot sliding after stalls.
      scene.animationTimeScale = dt / Math.max(0.001, rawDt);
      if (
        !state.paused &&
        !overlayOpen &&
        opening === 'playing' &&
        !state.interacting
      ) {
        phase += dt;
        coastal.update(phase);
        saveElapsed += dt;
        if (saveElapsed > 10) {
          saveElapsed = 0;
          saveExploration();
        }
      }
      lightElapsed += dt;
      if (!characters.studioOpen && lightElapsed > 0.5) {
        lightElapsed = 0;
        const daylight = daylightAt((10 + life.clock / 600) % 24);
        sun.intensity = daylight.sun;
        sky.intensity = daylight.ambient;
        scene.environmentIntensity = 0.08 + daylight.daylight * 0.72;
        sun.diffuse.set(
          1,
          0.94 - daylight.warmth * 0.21,
          0.85 - daylight.warmth * 0.3,
        );
        skyMaterial.alpha = 1;
        skyMaterial.reflectionTexture!.level = 0.12 + daylight.daylight * 0.88;
        scene.fogColor.set(
          0.1 + daylight.daylight * 0.47,
          0.15 + daylight.daylight * 0.53,
          0.22 + daylight.daylight * 0.54,
        );
      }
      rig.rotate(dt);
      let inputX = 0,
        inputZ = 0;
      const simulating =
        !characters.studioOpen &&
        !overlayOpen &&
        !state.paused &&
        !state.interacting &&
        opening === 'playing';
      if (simulating) streaming.update(playerRoot.position);
      plantingTick += dt;
      if (simulating && plantingTick > 0.5) {
        plantingTick = 0;
        for (const p of plantedRoots)
          p.root.setEnabled(
            Math.hypot(
              p.x - playerRoot.position.x,
              p.z - playerRoot.position.z,
            ) < p.range,
          );
      }
      life.update(
        dt,
        keys,
        playerRoot,
        state.paused ||
          state.interacting ||
          opening === 'menu' ||
          opening === 'exit' ||
          (overlayOpen && opening === 'playing') ||
          state.health <= 0,
      );
      if (simulating) roadSignals.update(dt, life.clock, playerRoot.position);
      if (!state.paused && !state.interacting && !overlayOpen)
        vitals.step(dt, life.impactSpeed);
      state.health = vitals.health;
      if (
        !state.paused &&
        !state.interacting &&
        !overlayOpen &&
        opening === 'playing' &&
        state.health > 0 &&
        !life.driving &&
        !seating.active
      ) {
        inputZ =
          Number(keys.has('w') || keys.has('arrowup')) -
          Number(keys.has('s') || keys.has('arrowdown'));
        inputX =
          Number(keys.has('d') || keys.has('arrowright')) -
          Number(keys.has('a') || keys.has('arrowleft'));
      }
      const before = playerRoot.position.clone();
      if (
        state.paused ||
        state.interacting ||
        overlayOpen ||
        opening !== 'playing' ||
        life.driving ||
        seating.active ||
        state.health <= 0
      ) {
        locomotion.vx = locomotion.vz = 0;
      } else {
        const delta = stepLocomotion(
          locomotion,
          inputX,
          inputZ,
          keys.has('shift'),
          rig.yaw.value,
          dt,
        );
        const next = moveWithCollision(playerRoot.position, delta.x, delta.z);
        if (!life.blocks(next)) {
          playerRoot.position.x = next.x;
          playerRoot.position.z = next.z;
        }
        if (Math.hypot(delta.x, delta.z) > 0.0005) {
          const desired = Math.atan2(delta.x, delta.z),
            turn = Math.atan2(
              Math.sin(desired - playerRoot.rotation.y),
              Math.cos(desired - playerRoot.rotation.y),
            );
          playerRoot.rotation.y += turn * (1 - Math.exp(-dt * 16));
        }
        if (Math.abs(next.x - before.x) < 0.0001) locomotion.vx = 0;
        if (Math.abs(next.z - before.z) < 0.0001) locomotion.vz = 0;
      }
      if (seating.active) {
        const pose = seating.update(state.paused || overlayOpen ? 0 : dt);
        if (pose) {
          playerRoot.position.set(pose.x, pose.y, pose.z);
          playerRoot.rotation.y = pose.yaw;
        }
      }
      const travelled = B.Vector3.Distance(before, playerRoot.position);
      const actual = travelled / Math.max(dt, 0.001);
      if (
        !life.driving &&
        !seating.active &&
        !state.paused &&
        !state.interacting &&
        !overlayOpen &&
        actual > 0.2
      ) {
        footstepDistance += travelled;
        if (footstepDistance > (keys.has('shift') ? 1.4 : 0.85)) {
          footstepDistance = 0;
          audio.step();
        }
      } else footstepDistance = 0;
      if (!life.driving && !seating.active)
        playerRoot.position.y = groundHeight(
          playerRoot.position.z,
          playerRoot.position.x,
        );
      const motion = life.driving
        ? life.seatPose
        : seating.active
          ? seating.pose
          : actual > 0.15
            ? keys.has('shift')
              ? 'Run'
              : 'Walk'
            : 'Idle';
      if (active !== motion) {
        const seatTransition =
          motion.startsWith('Sit') || active.startsWith('Sit');
        fading?.stop();
        fading = undefined;
        const outgoing = clips[active];
        const gait = !seatTransition && outgoing && clips[motion];
        const phase = outgoing?.animatables[0]?.masterFrame;
        if (gait) {
          fading = outgoing;
          fadeElapsed = 0;
        } else outgoing?.stop();
        if (clips[motion]) {
          clips[motion].enableBlending =
            motion === 'SitBench' || active === 'SitBench' || !seatTransition;
          clips[motion].start(true);
          clips[motion].setWeightForAllAnimatables(gait ? 0 : 1);
          if (
            gait &&
            phase !== undefined &&
            active !== 'Idle' &&
            motion !== 'Idle'
          )
            clips[motion].goToFrame(
              gaitFrame(
                phase,
                outgoing.from,
                outgoing.to,
                clips[motion].from,
                clips[motion].to,
              ),
            );
          if (seatTransition) clips[motion].goToFrame(clips[motion].from);
          // Static bench poses must continue sampling while their blend settles.
          // Pausing here would freeze the first (standing) blend sample.
          if (motion.startsWith('Sit') && motion !== 'SitBench')
            clips[motion].pause();
        }
        active = motion;
      }
      if (fading) {
        if (!state.paused && !overlayOpen) fadeElapsed += dt;
        const weight = fadeWeight(fadeElapsed);
        clips[active]?.setWeightForAllAnimatables(weight);
        fading.setWeightForAllAnimatables(1 - weight);
        if (weight === 1) {
          fading.stop();
          fading = undefined;
        }
      }
      for (const group of Object.values(clips))
        group.speedRatio =
          state.paused || state.interacting || overlayOpen || state.health <= 0
            ? 0
            : group.name === 'Walk'
              ? Math.max(0.2, actual / 1.012)
              : group.name === 'Run'
                ? Math.max(0.2, actual / 2.88)
                : 1;
      if (life.driving) {
        const drivingClip = clips[life.seatPose];
        if (drivingClip) {
          drivingClip.speedRatio = 0;
          const steer = Math.max(
            0,
            Math.min(1, ((life.steering * 2) / 0.9 + 1) / 2),
          );
          drivingClip.goToFrame(
            drivingClip.from + steer * (drivingClip.to - drivingClip.from),
          );
        }
      }
      setCharacterHeadVisible(
        player.meshes,
        !(life.driving && drivingCamera.mode === 2),
      );
      shadowTick += dt;
      if (!characters.studioOpen && shadowTick > 0.35) {
        shadowTick = 0;
        const map = shadow.getShadowMap();
        if (map)
          map.renderList = [
            ...new Set([
              ...staticCasters,
              // Selection can replace the player after the static snapshot.
              ...player.meshes,
              ...streamedCasters,
              ...life.casters(),
            ]),
          ].filter((m) => {
            const sphere = m.getBoundingInfo().boundingSphere;
            return (
              m.isEnabled() &&
              B.Vector3.Distance(sphere.centerWorld, playerRoot.position) -
                sphere.radiusWorld <
                65
            );
          });
      }
      const texel = 72 / 2048;
      const alongRight =
        Math.round(B.Vector3.Dot(playerRoot.position, shadowRight) / texel) *
        texel;
      const alongUp =
        Math.round(B.Vector3.Dot(playerRoot.position, shadowUp) / texel) *
        texel;
      const alongDepth =
        Math.round(
          B.Vector3.Dot(playerRoot.position, shadowDirection) / texel,
        ) *
          texel -
        80;
      sun.position.copyFrom(
        shadowRight
          .scale(alongRight)
          .add(shadowUp.scale(alongUp))
          .add(shadowDirection.scale(alongDepth)),
      );
      const clearance = (
        origin: { x: number; y: number; z: number },
        end: { x: number; y: number; z: number },
      ) => {
        const targetPoint = new B.Vector3(origin.x, origin.y, origin.z),
          endPoint = new B.Vector3(end.x, end.y, end.z);
        let allowed = canopyClearance(origin, end, crowns, 0.32);
        const dynamic = life.diagnostics();
        const volumes = [
          ...cameraVehicleBlockers(dynamic.vehicles).map((c) => ({
            center: { x: c.x, y: 0.6, z: c.z },
            yaw: c.yaw,
            radius: { x: 1.35, y: 0.8, z: 2.4 },
          })),
          ...dynamic.pedestrians.map((p) => ({
            center: { x: p.x, y: 0.9, z: p.z },
            radius: { x: 0.35, y: 0.9, z: 0.35 },
          })),
        ];
        allowed = Math.min(allowed, canopyClearance(origin, end, volumes, 0.2));
        const delta = endPoint.subtract(targetPoint),
          length = delta.length(),
          direction = delta.normalize();
        const right = new B.Vector3(direction.z, 0, -direction.x);
        for (const side of [-1, 0, 1]) {
          const offset = right.scale(side * 0.23);
          offset.y = side === 0 ? 0 : 0.15;
          const pick = scene.pickWithRay(
            new B.Ray(targetPoint.add(offset), direction, length),
            (m) => m.isPickable && m.isEnabled() && m.getTotalVertices() > 0,
          );
          if (pick?.hit)
            allowed = Math.min(allowed, Math.max(0.35, pick.distance - 0.28));
        }
        return allowed;
      };
      if (life.driving && !wasDriving)
        drivingCamera.enter(camera.position, camera.target, life.vehicle.yaw);
      if (!life.driving && wasDriving)
        rig.adopt(camera.position, camera.target);
      wasDriving = life.driving;
      if (life.driving) {
        const pose = drivingCamera.update(
          life.vehicle,
          life.model,
          life.vehicleGround,
          dt,
          clearance,
        );
        camera.minZ = 0.035;
        camera.setTarget(
          new B.Vector3(pose.target.x, pose.target.y, pose.target.z),
          false,
          true,
          true,
        );
        camera.setPosition(new B.Vector3(pose.end.x, pose.end.y, pose.end.z));
        camera.getViewMatrix(true);
      } else {
        camera.minZ = 0.18;
        const pose = rig.resolve(playerRoot.position, dt, clearance);
        commitCameraPose(camera, rig, pose.target);
      }
      if (opening !== 'playing') {
        const t = Math.min(1, (performance.now() - openingStarted) / 11000),
          u = t * t * (3 - 2 * t);
        const pos = menuIsPause
          ? openingEnd
          : {
              x: 18 * u + Math.sin(performance.now() / 15000) * 1.4,
              y: 10 - 3 * u,
              z: 39 - 9 * u + Math.cos(performance.now() / 18000) * 0.8,
            };
        const look = menuIsPause ? openingTarget : { x: 0, y: 2.4, z: -3 };
        camera.minZ = 0.18;
        camera.setTarget(
          new B.Vector3(look.x, look.y, look.z),
          false,
          true,
          true,
        );
        camera.setPosition(new B.Vector3(pos.x, pos.y, pos.z));
        camera.getViewMatrix(true);
      } else if (gameplayBlend < 1) {
        gameplayBlend = Math.min(1, gameplayBlend + dt / 1.25);
        const t = gameplayBlend * gameplayBlend * (3 - 2 * gameplayBlend),
          pos = camera.position.clone(),
          look = camera.target.clone();
        const mix = (a: number, b: number) => a + (b - a) * t;
        camera.setTarget(
          new B.Vector3(
            mix(openingTarget.x, look.x),
            mix(openingTarget.y, look.y),
            mix(openingTarget.z, look.z),
          ),
          false,
          true,
          true,
        );
        camera.setPosition(
          new B.Vector3(
            mix(openingEnd.x, pos.x),
            mix(openingEnd.y, pos.y),
            mix(openingEnd.z, pos.z),
          ),
        );
        camera.getViewMatrix(true);
      }
      const nearbyAction = currentAction();
      arrivalRing.setEnabled(
        driveObjective.progress.stage !== 'available' &&
          Math.hypot(
            playerRoot.position.x - CITY_ARRIVAL.x,
            playerRoot.position.z - CITY_ARRIVAL.z,
          ) < 110,
      );
      if (driveObjective.progress.stage === 'complete')
        arrivalMaterial.emissiveColor.set(0.28, 0.65, 0.46);
      else arrivalMaterial.emissiveColor.set(0.7, 0.5, 0.22);
      const worldActive =
        !state.paused &&
        !state.interacting &&
        !overlayOpen &&
        opening === 'playing' &&
        state.health > 0;
      driveObjective.update(
        playerRoot.position,
        life.driving,
        life.driving ? life.vehicle.speed : 0,
        dt,
        worldActive,
      );
      state = {
        ...state,
        x: playerRoot.position.x,
        z: playerRoot.position.z,
        speed: life.driving ? Math.abs(life.vehicle.speed) : actual,
        near: nearEntrance(playerRoot.position),
        motion: life.driving ? 'Driving' : motion,
        driving: life.driving,
        cameraView: life.driving
          ? DRIVING_VIEWS[drivingCamera.mode]
          : 'On foot',
        interactionMode: life.driving
          ? 'vehicle'
          : seating.active
            ? 'seated'
            : 'on-foot',
        aimedTarget,
        nearVehicle: !life.driving && life.nearby(playerRoot.position),
        seated: seating.active,
        interactionLabel: nearbyAction?.label ?? null,
        interactionDisabled: nearbyAction?.disabled ?? null,
        actions: contextualActions().map(({ id, label, disabled, hint }) => ({
          id,
          label,
          disabled,
          hint,
        })),
        selectedAction: selectedAction,
        objective: { ...driveObjective.progress },
        availableVehicle: life.driving
          ? null
          : (life.availableVehicles(playerRoot.position)[0] ?? null),
        heading: life.driving ? life.vehicle.yaw : playerRoot.rotation.y,
        district: districtAt(playerRoot.position.x, playerRoot.position.z),
      };
      ring.scaling.setAll(1 + Math.sin(phase * 2) * 0.04);
      const contextKey = JSON.stringify([
        state.actions,
        state.selectedAction,
        state.objective.stage,
      ]);
      if (phase - lastNotify > 0.15 || lastContext !== contextKey) {
        lastContext = contextKey;
        lastNotify = phase;
        publish();
      }
      if (import.meta.env.DEV) {
        window.__CODEVERSE__ = {
          ...state,
          playerY: playerRoot.position.y,
          city: life.diagnostics(),
          interactionTarget: (() => {
            const i = nearbyAction;
            return i
              ? {
                  id: i.id,
                  owner: claims.owner(i.id) ?? null,
                  position: i.position,
                  disabled: i.disabled ?? null,
                }
              : null;
          })(),
          frameDt: rawDt,
          cameraAlpha: camera.alpha,
          cameraRadius: camera.radius,
          meshes: scene.meshes.length,
          skeletons: scene.skeletons.length,
          animationGroups: scene.animationGroups.length,
          triangles: scene.meshes.reduce(
            (s, m) => s + m.getTotalIndices() / 3,
            0,
          ),
        };
        ownedDiagnostics = window.__CODEVERSE__;
      }
    };
    // Babylon runs camera.update BEFORE onBeforeRender. Simulation must precede
    // animations and camera update, not mutate a pose already consumed by them.
    const observer = scene.onBeforeAnimationsObservable.add(update);
    listeners.push(() => scene.onBeforeAnimationsObservable.remove(observer));
    checkAborted(signal);
    listeners.push(installRenderAudit(scene));
    loadingStage('World ready');
    publish();
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}

declare global {
  interface Window {
    __CODEVERSE__?: GameState & {
      city: ReturnType<
        Awaited<ReturnType<typeof createCityLife>>['diagnostics']
      >;
      interactionTarget: {
        id: string;
        owner: string | null;
        position: { x: number; z: number };
        disabled: string | null;
      } | null;
      frameDt: number;
      playerY: number;
      cameraAlpha: number;
      cameraRadius: number;
      meshes: number;
      skeletons: number;
      animationGroups: number;
      triangles: number;
    };
  }
}
