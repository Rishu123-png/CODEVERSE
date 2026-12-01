import * as B from './babylon';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import {
  coastalPoint,
  COAST_SEGMENTS,
  COASTLINE,
  GEOGRAPHY_CENTER,
} from './worldGeography';
/** Bounded coastal replacement: shared shoreline, beach, shallows and batched rocks.
 * All new geometry stays outside the existing collidable city. No reflection pass. */
export function createCoastalLandscape(
  scene: B.Scene,
  shadow?: B.ShadowGenerator,
) {
  const legacyLand = scene.getMeshByName('city distant landform'),
    legacyEnabled = legacyLand?.isEnabled(false);
  legacyLand?.setEnabled(false);
  const changed: { mesh: B.Mesh; material: B.Mesh['material'] }[] = [];
  const materials: B.PBRMaterial[] = [],
    meshes: B.Mesh[] = [];
  const makeMaterial = (name: string, color: string, roughness: number) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = B.Color3.FromHexString(color).toLinearSpace();
    m.roughness = roughness;
    m.metallic = 0;
    materials.push(m);
    return m;
  };
  const noise = (x: number, z: number) => {
    const a = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return a - Math.floor(a);
  };
  const pixels = new Uint8Array(128 * 128 * 4),
    normalPixels = new Uint8Array(128 * 128 * 4);
  for (let z = 0; z < 128; z++)
    for (let x = 0; x < 128; x++) {
      const p = (z * 128 + x) * 4,
        n = 0.86 + noise(x, z) * 0.14;
      pixels.set([n * 255, n * 255, n * 255, 255], p);
      // Integer-frequency periodic waves have matching tile-edge values and
      // derivatives. The old nonperiodic normal had visible checker seams once
      // texture wrapping was repaired. Directional cross-waves avoid a grid.
      const wave = (u: number, v: number) => {
          const tau = Math.PI * 2;
          return (
            0.45 * Math.sin(tau * (u * 4 + v + 0.3 * Math.sin(tau * v))) +
            0.18 * Math.cos(tau * (u * 9 - v * 2)) +
            0.12 * Math.sin(tau * (u * 13 + v * 5))
          );
        },
        u = x / 128,
        v = z / 128,
        eps = 1 / 128,
        dx = wave(u + eps, v) - wave(u - eps, v),
        dz = wave(u, v + eps) - wave(u, v - eps);
      normalPixels.set([128 + dx * 18, 128 + dz * 18, 254, 255], p);
    }
  const grain = RawTexture.CreateRGBATexture(
      pixels,
      128,
      128,
      scene,
      true,
      false,
    ),
    ripples = RawTexture.CreateRGBATexture(
      normalPixels,
      128,
      128,
      scene,
      true,
      false,
    );
  // RawTexture defaults to CLAMP: world-space UVs outside [0,1] otherwise
  // stretch the edge texels into the observed metre-long coastal stripes.
  grain.wrapU = grain.wrapV = B.Texture.WRAP_ADDRESSMODE;
  ripples.wrapU = ripples.wrapV = B.Texture.WRAP_ADDRESSMODE;
  ripples.gammaSpace = false;
  grain.anisotropicFilteringLevel = 16;
  const soil = makeMaterial(
    'original granular coastal terrain',
    '#ffffff',
    0.96,
  );
  soil.albedoTexture = grain;
  const grass = makeMaterial(
    'original subdued city groundcover',
    '#415b32',
    0.98,
  );
  grass.albedoTexture = grain;
  for (const name of ['city continuous landscape substrate']) {
    const mesh = scene.getMeshByName(name);
    if (mesh instanceof B.Mesh) {
      changed.push({ mesh, material: mesh.material });
      mesh.material = grass;
    }
  }
  const build = (
    name: string,
    positions: number[],
    indices: number[],
    colors: number[],
    material: B.PBRMaterial,
    uvs?: number[],
  ) => {
    const mesh = new B.Mesh(name, scene),
      v = new VertexData(),
      normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    v.positions = positions;
    v.indices = indices;
    v.normals = normals;
    v.colors = colors;
    if (uvs) v.uvs = uvs;
    v.applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    meshes.push(mesh);
    return mesh;
  };
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    rings = Array.from({ length: 33 }, (_, i) => (i / 32) * 1.16);
  for (let r = 0; r < rings.length; r++)
    for (let i = 0; i < COAST_SEGMENTS; i++) {
      const p = coastalPoint(i, rings[r]);
      positions.push(p.x, p.y, p.z);
      uvs.push(p.x * 0.025, p.z * 0.025);
      // A continuous material gradient, perturbed in world space; no concentric
      // colour bands or per-triangle random shading. All channels linearized.
      const t = rings[r],
        blend = Math.max(
          0,
          Math.min(
            1,
            (t - 0.12 + 0.055 * Math.sin(p.x * 0.18) * Math.sin(p.z * 0.13)) /
              0.62,
          ),
        ),
        u = blend * blend * (3 - 2 * blend),
        grassColor = [0.36, 0.43, 0.27],
        sandColor = [0.68, 0.63, 0.48],
        shade = 0.96 + 0.04 * Math.sin(p.x * 0.21 + p.z * 0.16);
      colors.push(
        ...grassColor.map((v, k) =>
          Math.pow((v + (sandColor[k] - v) * u) * shade, 2.2),
        ),
        1,
      );
      if (r < rings.length - 1) {
        const a = r * COAST_SEGMENTS + i,
          b = r * COAST_SEGMENTS + ((i + 1) % COAST_SEGMENTS),
          c = a + COAST_SEGMENTS,
          d = b + COAST_SEGMENTS;
        indices.push(a, c, b, b, c, d);
      }
    }
  build(
    'shared geography / coastal margin',
    positions,
    indices,
    colors,
    soil,
    uvs,
  );
  const water = makeMaterial('original opaque coastal water', '#18576b', 0.26);
  water.indexOfRefraction = 1.333;
  water.environmentIntensity = 0.38;
  const sea = B.MeshBuilder.CreateGround(
    'shared geography / surrounding sea',
    { width: 6000, height: 6000, subdivisions: 32 },
    scene,
  );
  sea.position.set(GEOGRAPHY_CENTER.x, -0.62, GEOGRAPHY_CENTER.z);
  sea.material = water;
  sea.isPickable = false;
  sea.freezeWorldMatrix();
  meshes.push(sea);
  ripples.uScale = 150;
  ripples.vScale = 150;
  ripples.level = 0.28;
  water.bumpTexture = ripples;
  // A single opaque shallow-water ribbon, never a stack of transparent ocean planes.
  const surf = makeMaterial('original shoreline shallows', '#ffffff', 0.36),
    sp: number[] = [],
    si: number[] = [],
    sc: number[] = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < COAST_SEGMENTS; i++) {
      const p = coastalPoint(i, 1 + r * 0.055);
      sp.push(p.x, -0.607, p.z);
      const c =
          r === 0
            ? [0.59, 0.68, 0.59]
            : r === 1
              ? [0.29, 0.49, 0.48]
              : [0.23, 0.42, 0.45],
        n = 0.88 + noise(i, r) * 0.12;
      sc.push(...c.map((v) => Math.pow(v * n, 2.2)), 1);
      if (r < 2) {
        const a = r * COAST_SEGMENTS + i,
          b = r * COAST_SEGMENTS + ((i + 1) % COAST_SEGMENTS),
          c = a + COAST_SEGMENTS,
          d = b + COAST_SEGMENTS;
        si.push(a, c, b, b, c, d);
      }
    }
  build('shared geography / shoreline shallows', sp, si, sc, surf);
  // Irregular low-poly stones are combined into one mesh, not hundreds of scene nodes.
  const rp: number[] = [],
    ri: number[] = [],
    rc: number[] = [];
  for (let k = 0; k < 416; k++) {
    const revetment = k >= 96;
    const index =
      (((revetment ? k - 96 : k) + noise(k, 21) * 0.85) * COAST_SEGMENTS) /
      (revetment ? 320 : 96);
    const profile = coastalPoint(index, 1),
      inner = coastalPoint(index, 0),
      width = Math.hypot(profile.x - inner.x, profile.z - inner.z);
    const p = coastalPoint(
      index,
      revetment ? 2.4 / width : 0.42 + noise(k, 1) * 0.47,
    );

    const size = revetment
        ? 0.45 + noise(k, 3) * 0.8
        : 0.35 + noise(k, 3) * 1.3,
      base = rp.length / 3;
    for (let row = 0; row <= 4; row++)
      for (let j = 0; j < 8; j++) {
        const phi = (row / 4) * Math.PI,
          a = (j / 8) * Math.PI * 2,
          s = size * (0.84 + noise(k + j, row) * 0.25);
        rp.push(
          p.x + Math.sin(phi) * Math.cos(a) * s,
          p.y - size * 0.28 + Math.cos(phi) * s * 0.65,
          p.z + Math.sin(phi) * Math.sin(a) * s * 0.8,
        );
        const c = 0.5 + noise(k, row + j) * 0.17;
        rc.push(c, c * 0.99, c * 0.87, 1);
        if (row < 4) {
          const t = base + row * 8 + j,
            u = base + row * 8 + ((j + 1) % 8);
          ri.push(t, u, t + 8, u, u + 8, t + 8);
        }
      }
  }
  const rock = makeMaterial(
    'original weathered coastal revetment',
    '#c1c5b2',
    0.94,
  );
  const stones = build(
    'shared geography / batched coastal stones',
    rp,
    ri,
    rc,
    rock,
  );
  shadow?.addShadowCaster(stones);
  // Coastal marram: clumps on the dry upper margin only, embedded at the
  // exact same terrain height. One opaque batch, no alpha cards/overdraw,
  // no simulation nodes or colliders outside the traversable world.
  const vp: number[] = [],
    vi: number[] = [],
    vc: number[] = [];
  for (let k = 0; k < 640; k++) {
    const i = noise(k, 31) * COAST_SEGMENTS,
      t = 0.12 + noise(k, 32) * 0.37,
      p = coastalPoint(i, t);
    // Deliberate patches separated by bare sand, not uniform scatter.
    if (Math.sin(p.x * 0.031 + p.z * 0.017) < -0.12) continue;
    for (let blade = 0; blade < 5; blade++) {
      const a = noise(k, blade + 40) * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a),
        w = 0.06 + noise(k, blade + 50) * 0.05,
        h = 0.35 + noise(k, blade + 60) * 0.65,
        base = vp.length / 3;
      vp.push(
        p.x - dx * w,
        p.y - 0.04,
        p.z - dz * w,
        p.x + dx * w,
        p.y - 0.04,
        p.z + dz * w,
        p.x + dz * h * 0.22,
        p.y + h,
        p.z - dx * h * 0.22,
      );
      // One triangle with two-sided lighting: reversed duplicate faces cancel
      // ComputeNormals and made the initial diagnostic grass render black.
      vi.push(base, base + 1, base + 2);
      for (let n = 0; n < 3; n++)
        vc.push(0.19 + n * 0.035, 0.25 + n * 0.03, 0.095 + n * 0.02, 1);
    }
  }
  const vegetation = makeMaterial('original coastal marram', '#ffffff', 0.98);
  vegetation.backFaceCulling = false;
  vegetation.twoSidedLighting = true;
  build('shared geography / batched coastal planting', vp, vi, vc, vegetation);
  // Exact map/render correspondence is available without a second hand-authored coast.
  sea.metadata = { shoreline: COASTLINE };
  let disposed = false;
  return {
    update(time: number) {
      if (disposed) return;
      ripples.uOffset = (time * 0.002) % 1;
      ripples.vOffset = (time * 0.0013) % 1;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const { mesh, material } of changed)
        if (!mesh.isDisposed()) mesh.material = material;
      if (legacyLand && !legacyLand.isDisposed() && legacyEnabled !== undefined)
        legacyLand.setEnabled(legacyEnabled);
      shadow?.removeShadowCaster(stones);
      meshes.forEach((m) => m.dispose());
      materials.forEach((m) => m.dispose());
      grain.dispose();
      ripples.dispose();
    },
  };
}
