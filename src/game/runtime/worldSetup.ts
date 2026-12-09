import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { checkAborted } from '../../graphics/rendererPolicy';
import { retireRemovedMeshReferences } from '../../graphics/meshReferences';
import * as B from '../babylon';
import type { CanopyVolume } from '../cameraClearance';
import { CITY_TREES, SIGNAL_POLES, WORLD_PARCELS } from '../cityLayout';
import { STUNT_RAMPS } from '../leonidaEvents';
import { viceAtmosphereAt } from '../dayCycle';
import type { QualityProfile } from '../../graphics/graphicsSettings';
import type { WeatherState } from '../weatherSystem';
import { ACCENT_TREES, STREET_TREES } from '../districtLayout';
import { CITY_ARRIVAL } from '../driveObjective';

export interface PlantedRoot {
  root: B.TransformNode;
  x: number;
  z: number;
  range: number;
}

export interface WorldAtmosphere {
  sky: B.HemisphericLight;
  sun: B.DirectionalLight;
  shadow: B.ShadowGenerator;
  daylight: B.CubeTexture;
  skyMaterial: B.StandardMaterial;
  shadowDirection: B.Vector3;
  shadowRight: B.Vector3;
  shadowUp: B.Vector3;
  updateDaylight: (
    hour: number,
    weather: WeatherState,
    studioOpen: boolean,
  ) => void;
}

export async function setupAtmosphere(
  scene: B.Scene,
  signal: AbortSignal,
): Promise<WorldAtmosphere> {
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

  const shadow = new B.ShadowGenerator(1024, sun);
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
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 110;

  const shadowDirection = sun.direction.normalizeToNew();
  const shadowRight = B.Vector3.Cross(
    B.Vector3.Up(),
    shadowDirection,
  ).normalize();
  const shadowUp = B.Vector3.Cross(shadowDirection, shadowRight).normalize();

  const size = 128;
  const faces = await Promise.all(
    Array.from({ length: 6 }, async (_, i) => {
      const response = await fetch(`/assets/world/sky-${i}.rgba`, { signal });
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

  let lastWetness = -1;
  const roadMaterials: Array<{
    mat: B.PBRMaterial;
    baseRoughness: number;
    baseEnv: number;
  }> = [];
  let roadScanDone = false;

  const updateDaylight = (
    hour: number,
    weather: WeatherState,
    studioOpen: boolean,
  ) => {
    const atmo = viceAtmosphereAt(hour, weather.rainIntensity);
    const flash = weather.lightningFlash;
    sun.intensity = atmo.sunIntensity + flash * 1.4;
    sky.intensity = atmo.ambientIntensity + flash * 0.45;
    sky.groundColor.set(
      atmo.skyGroundColor[0],
      atmo.skyGroundColor[1],
      atmo.skyGroundColor[2],
    );
    scene.environmentIntensity = atmo.environmentIntensity + flash * 0.35;
    sun.diffuse.set(atmo.sunColor[0], atmo.sunColor[1], atmo.sunColor[2]);
    skyMaterial.alpha = 1;
    skyMaterial.reflectionTexture!.level = atmo.skyReflectionLevel;
    skyMaterial.emissiveColor.set(
      atmo.warmth * 0.24 + atmo.night * 0.03 + flash * 0.3,
      atmo.warmth * 0.08 + atmo.night * 0.02 + flash * 0.32,
      atmo.warmth * 0.14 + atmo.night * 0.09 + flash * 0.4,
    );
    scene.fogDensity = weather.fogDensity;
    scene.fogColor.set(
      Math.min(1, atmo.fogColor[0] + flash * 0.3),
      Math.min(1, atmo.fogColor[1] + flash * 0.32),
      Math.min(1, atmo.fogColor[2] + flash * 0.38),
    );
    scene.clearColor.set(
      atmo.clearColor[0],
      atmo.clearColor[1],
      atmo.clearColor[2],
      1,
    );

    if (!studioOpen) {
      if (!roadScanDone && scene.materials.length > 0) {
        for (const m of scene.materials) {
          if (
            m instanceof B.PBRMaterial &&
            /road|carriageway|asphalt|wearing course|paving/i.test(m.name)
          ) {
            roadMaterials.push({
              mat: m,
              baseRoughness: m.roughness ?? 0.85,
              baseEnv: m.environmentIntensity ?? 1,
            });
          }
        }
        roadScanDone = roadMaterials.length > 0;
      }
      if (Math.abs(weather.wetness - lastWetness) > 0.02) {
        lastWetness = weather.wetness;
        for (const entry of roadMaterials) {
          entry.mat.roughness =
            entry.baseRoughness * (1 - weather.wetness * 0.72);
          entry.mat.environmentIntensity =
            entry.baseEnv * (1 + weather.wetness * 0.85);
        }
      }
    }
  };

  return {
    sky,
    sun,
    shadow,
    daylight,
    skyMaterial,
    shadowDirection,
    shadowRight,
    shadowUp,
    updateDaylight,
  };
}

export function createTextPlane(
  scene: B.Scene,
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

export function setupPlazaMarkers(scene: B.Scene, shadow: B.ShadowGenerator) {
  const accent = new B.PBRMaterial('CodeVerse blue', scene);
  accent.albedoColor = B.Color3.FromHexString('#146ddd');
  accent.roughness = 0.4;
  accent.metallic = 0.25;
  accent.emissiveColor = new B.Color3(0.01, 0.12, 0.5);

  const box = (name: string, center: number[], dims: number[]) => {
    const m = B.MeshBuilder.CreateBox(
      name,
      { width: dims[0], height: dims[1], depth: dims[2] },
      scene,
    );
    m.position.set(center[0], center[1], center[2]);
    m.material = accent;
    m.receiveShadows = true;
    shadow.addShadowCaster(m);
    return m;
  };

  createTextPlane(
    scene,
    'original CodeVerse wordmark',
    'CODEVERSE',
    7.7,
    0.97,
    new B.Vector3(0, 11.65, 1.37),
    94,
  );
  createTextPlane(
    scene,
    'learning city sign',
    'LEARNING CITY',
    6.4,
    0.5,
    new B.Vector3(0, 10.65, 1.37),
    48,
    '#62baff',
  );
  createTextPlane(
    scene,
    'entrance wayfinding',
    'CENTRAL PLAZA  /  WELCOME',
    5.8,
    0.38,
    new B.Vector3(0, 3.72, 0.16),
    58,
    '#e1d7bd',
  );
  box('entry left accent', [-4.25, 1.8, 0.18], [0.035, 3.5, 0.08]);
  box('entry right accent', [4.25, 1.8, 0.18], [0.035, 3.5, 0.08]);
  for (const x of [-4.25, 4.25])
    box('front plaza inlay ' + x, [x, 0.008, 6], [0.055, 0.012, 9]);

  for (const p of WORLD_PARCELS.filter(
    (p) =>
      p.style !== 'terrace' &&
      p.style !== 'gable' &&
      !p.family &&
      !p.variant &&
      p.style !== 'park',
  )) {
    const sign = createTextPlane(
      scene,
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

  const ring = B.MeshBuilder.CreateTorus(
    'entrance information marker',
    { diameter: 1.1, thickness: 0.035, tessellation: 48 },
    scene,
  );
  ring.position.set(0, 0.035, 1.8);
  ring.material = accent;
  ring.isPickable = false;

  createTextPlane(
    scene,
    'information marker glyph',
    'i',
    0.3,
    0.4,
    new B.Vector3(0, 1.65, 1.8),
    170,
    '#80c6ff',
  );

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

  return {
    ring,
    arrivalRing,
    arrivalMaterial,
    dispose() {
      arrivalRing.dispose();
      arrivalMaterial.dispose();
    },
  };
}

export function setupLeonidaWorldProps(scene: B.Scene) {
  const lampMat = new B.StandardMaterial('vice streetlight glow', scene);
  lampMat.diffuseColor = B.Color3.FromHexString('#ffdba6');
  lampMat.emissiveColor = B.Color3.FromHexString('#ffbf70');
  lampMat.disableLighting = true;

  const lampBoxes = SIGNAL_POLES.filter((_, i) => i % 2 === 0).map((p, i) => {
    const m = B.MeshBuilder.CreateBox(
      `vice-lamp-${i}`,
      { width: 0.42, height: 0.16, depth: 0.42 },
      scene,
    );
    m.position.set(p.x, 4.35, p.z);
    m.isPickable = false;
    return m;
  });
  const streetlights =
    lampBoxes.length > 0
      ? B.Mesh.MergeMeshes(lampBoxes, true, true, undefined, false, false)
      : null;
  if (streetlights) {
    streetlights.name = 'vice-streetlights-batch';
    streetlights.material = lampMat;
    streetlights.isPickable = false;
    streetlights.doNotSyncBoundingInfo = true;
    streetlights.freezeWorldMatrix();
    streetlights.setEnabled(false);
  }

  const rampMat = new B.PBRMaterial('leonida stunt ramp', scene);
  rampMat.albedoColor = B.Color3.FromHexString('#213646');
  rampMat.roughness = 0.55;
  rampMat.metallic = 0.25;
  rampMat.emissiveColor = B.Color3.FromHexString('#0c3852');

  const rampMeshes = STUNT_RAMPS.map((r) => {
    const m = B.MeshBuilder.CreateBox(
      `stunt-ramp-${r.id}`,
      { width: r.width, height: 0.35, depth: r.length },
      scene,
    );
    m.position.set(r.x, 0.32, r.z);
    m.rotation.y = r.yaw;
    m.rotation.x = -0.22;
    m.isPickable = false;
    return m;
  });
  const ramps = B.Mesh.MergeMeshes(
    rampMeshes,
    true,
    true,
    undefined,
    false,
    false,
  );
  if (ramps) {
    ramps.name = 'leonida-stunt-ramps-batch';
    ramps.material = rampMat;
    ramps.isPickable = false;
    ramps.receiveShadows = true;
    ramps.doNotSyncBoundingInfo = true;
    ramps.freezeWorldMatrix();
  }

  const raceMat = new B.StandardMaterial('leonida race checkpoint', scene);
  raceMat.diffuseColor = B.Color3.FromHexString('#ff52c8');
  raceMat.emissiveColor = B.Color3.FromHexString('#ff2fb2');
  raceMat.disableLighting = true;

  const raceRing = B.MeshBuilder.CreateTorus(
    'leonida-race-checkpoint-ring',
    { diameter: 14, thickness: 0.22, tessellation: 32 },
    scene,
  );
  raceRing.material = raceMat;
  raceRing.isPickable = false;
  raceRing.setEnabled(false);

  return {
    update(
      neonGlow: number,
      raceTarget?: { x: number; z: number } | null,
      phase = 0,
    ) {
      if (streetlights) {
        const showLamps = neonGlow > 0.24;
        if (streetlights.isEnabled() !== showLamps) {
          streetlights.setEnabled(showLamps);
        }
      }
      if (raceTarget) {
        if (!raceRing.isEnabled()) raceRing.setEnabled(true);
        raceRing.position.set(raceTarget.x, 0.35, raceTarget.z);
        raceRing.scaling.setAll(1 + Math.sin(phase * 4) * 0.05);
      } else if (raceRing.isEnabled()) {
        raceRing.setEnabled(false);
      }
    },
    dispose() {
      streetlights?.dispose();
      lampMat.dispose();
      ramps?.dispose();
      rampMat.dispose();
      raceRing.dispose();
      raceMat.dispose();
    },
  };
}

export async function setupPlanting(
  scene: B.Scene,
  shadow: B.ShadowGenerator,
  load: (file: string) => Promise<AssetContainer>,
) {
  const crowns: CanopyVolume[] = [];
  const plantedRoots: PlantedRoot[] = [];
  const plantingAssets = new Map<string, AssetContainer>();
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
    if (!reused) place(container.rootNodes as B.TransformNode[], placements[0]);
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

  await Promise.all([
    load('canopy.glb'),
    load('oak.glb'),
    load('blossom.glb'),
    load('underplanting.glb'),
  ]);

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

  return { crowns, plantedRoots };
}

export function setupPostProcessing(
  scene: B.Scene,
  camera: B.ArcRotateCamera,
  daylight: B.CubeTexture,
  playerMeshes: AbstractMesh[],
  shadow: B.ShadowGenerator,
  staticCasters: Set<AbstractMesh>,
) {
  const glazing = scene.materials.filter(
    (m) =>
      m instanceof B.PBRMaterial && /neutral low iron glazing/.test(m.name),
  ) as B.PBRMaterial[];

  const probe = new B.ReflectionProbe(
    'actual plaza facade reflection',
    128,
    scene,
    true,
    true,
    true,
  );
  const retire = retireRemovedMeshReferences(scene, staticCasters, () => [
    probe.renderList,
  ]);

  probe.position.set(0, 4.5, 3);
  probe.renderList = scene.meshes.filter(
    (m) =>
      m.isEnabled() &&
      !playerMeshes.includes(m) &&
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

  let ao: B.SSAO2RenderingPipeline | undefined;
  let glow: B.GlowLayer | undefined;
  let currentTier: QualityProfile['tier'] | undefined;

  const fxaa = new B.FxaaPostProcess('final edge antialiasing', 1, camera);

  // Lightweight procedural rain streak emitter using an inline dynamic droplet texture.
  const rainTex = new B.DynamicTexture(
    'leonida rain streak',
    { width: 8, height: 64 },
    scene,
    false,
  );
  const rCtx = rainTex.getContext();
  if (rCtx && typeof rCtx.createLinearGradient === 'function') {
    const grad = rCtx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(180,225,255,0)');
    grad.addColorStop(0.5, 'rgba(195,235,255,0.75)');
    grad.addColorStop(1, 'rgba(220,245,255,0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(2, 0, 4, 64);
    rainTex.update();
  }

  const rainEmitter = new B.TransformNode('leonida rain anchor', scene);
  const rain = new B.ParticleSystem('leonida rain', 420, scene);
  rain.particleTexture = rainTex;
  rain.emitter = rainEmitter as unknown as AbstractMesh;
  rain.minEmitBox = new B.Vector3(-18, 12, -18);
  rain.maxEmitBox = new B.Vector3(18, 16, 18);
  rain.color1 = new B.Color4(0.75, 0.88, 1, 0.45);
  rain.color2 = new B.Color4(0.58, 0.78, 0.98, 0.25);
  rain.colorDead = new B.Color4(0.5, 0.7, 0.95, 0);
  rain.minSize = 0.14;
  rain.maxSize = 0.24;
  rain.minScaleY = 6;
  rain.maxScaleY = 9;
  rain.minLifeTime = 0.42;
  rain.maxLifeTime = 0.65;
  rain.emitRate = 0;
  rain.direction1 = new B.Vector3(-1.5, -24, -1.5);
  rain.direction2 = new B.Vector3(-0.5, -28, -0.5);
  rain.minEmitPower = 1;
  rain.maxEmitPower = 1.4;
  rain.updateSpeed = 0.025;
  rain.start();

  const applyQuality = (quality: QualityProfile) => {
    if (currentTier === quality.tier) return;
    currentTier = quality.tier;
    scene.getEngine().setHardwareScalingLevel(quality.hardwareScalingLevel);
    if (quality.ssao === 'off') {
      ao?.dispose();
      ao = undefined;
    } else if (!ao) {
      ao = new B.SSAO2RenderingPipeline(
        'plaza contact occlusion',
        scene,
        { ssaoRatio: 0.5, blurRatio: 0.75 },
        [camera],
        true,
      );
      ao.radius = 0.65;
      ao.totalStrength = 0.58;
      ao.base = 0.82;
      ao.samples = quality.ssao === 'medium' ? 12 : 8;
      ao.textureSamples = 1;
      ao.bilateralSoften = 1.0;
      ao.bilateralTolerance = 0.15;
      ao.expensiveBlur = false;
    }
    if (!quality.glow) {
      glow?.dispose();
      glow = undefined;
    } else if (!glow) {
      glow = new B.GlowLayer('vice neon bloom', scene, {
        mainTextureFixedSize: 256,
        blurKernelSize: 16,
      });
      glow.intensity = 0.25;
    }
  };

  return {
    applyQuality,
    updateAtmosphereEffects(
      playerPos: B.Vector3,
      rainIntensity: number,
      neonGlow: number,
      paused: boolean,
      quality: QualityProfile,
    ) {
      applyQuality(quality);
      if (glow) glow.intensity = 0.18 + neonGlow * 0.34;
      rainEmitter.position.set(playerPos.x, playerPos.y, playerPos.z);
      rain.emitRate =
        paused || rainIntensity <= 0.05 ? 0 : rainIntensity * quality.rainCap;
    },
    dispose() {
      rain.stop();
      rain.dispose();
      rainTex.dispose();
      rainEmitter.dispose();
      glow?.dispose();
      retire();
      fxaa.dispose();
      ao?.dispose();
      probe.dispose();
    },
  };
}
