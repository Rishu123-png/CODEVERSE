import * as B from './babylon';
/** Shared-material policy also runs for newly streamed materials. No per-frame
 * reclassification, cloned textures, screen-space refraction or distant probes. */
const styled = new WeakSet<B.Material>();
export function styleCityMaterial(material: B.Material) {
  if (styled.has(material) || !(material instanceof B.PBRMaterial)) return;
  styled.add(material);
  const name = material.name.toLowerCase();
  if (/glazing|vision glass|shaded window glass|balustrade glass/.test(name)) {
    material.metallic = 0;
    material.roughness = 0.11;
    material.indexOfRefraction = 1.52;
    material.alpha = Math.min(material.alpha, 0.23);
    material.useRadianceOverAlpha = true;
    material.useSpecularOverAlpha = true;
    material.environmentIntensity = 1.15;
    material.backFaceCulling = true;
  } else if (/recessed interior wall|room back|interior chalk/.test(name)) {
    material.albedoColor.scaleInPlace(0.64);
    material.roughness = 0.94;
  } else if (/fired clay|brick/.test(name)) {
    material.roughness = 0.86;
    if (material.bumpTexture) material.bumpTexture.level = 0.65;
  } else if (/champagne rainscreen/.test(name)) {
    material.roughness = 0.36;
    material.metallic = 0.65;
  } else if (/leaf|leaves/.test(name)) {
    material.metallic = 0;
    material.roughness = 0.78;
    material.twoSidedLighting = true;
  }
}
export function createCityArt(scene: B.Scene) {
  scene.materials.forEach(styleCityMaterial);
  return () => {};
}
/** Bounded frontage composition on existing solid envelopes. Not map expansion.
 * Merge by shared material; decorative canopies are above walking headroom. */
export function createFrontageArt(scene: B.Scene) {
  const materials: B.PBRMaterial[] = [],
    batches = new Map<B.PBRMaterial, B.Mesh[]>();
  const mat = (name: string, color: string, rough: number, metal = 0) => {
    const m = new B.PBRMaterial('frontage ' + name, scene);
    m.albedoColor = B.Color3.FromHexString(color);
    m.roughness = rough;
    m.metallic = metal;
    materials.push(m);
    return m;
  };
  const brass = mat('oxidised bronze', '#74674b', 0.48, 0.65),
    canvas = mat('forest awning canvas', '#243e3c', 0.95),
    stone = mat('entry limestone', '#a79b86', 0.83),
    dark = mat('roof services', '#394449', 0.8),
    warm = mat('warm lens', '#d4b484', 0.4);
  warm.emissiveColor = B.Color3.FromHexString('#b19a6a').scale(0.22);
  const box = (name: string, p: number[], s: number[], m: B.PBRMaterial) => {
    const mesh = B.MeshBuilder.CreateBox(
      name,
      { width: s[0], height: s[1], depth: s[2] },
      scene,
    );
    mesh.position.set(p[0], p[1], p[2]);
    mesh.material = m;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    const batch = batches.get(m) ?? [];
    batch.push(mesh);
    batches.set(m, batch);
  };
  // West Exchange's east facade and Arts Hall's west facade face the existing plaza.
  for (const [side, height] of [
    [-1, 21],
    [1, 14],
  ]) {
    const wall = side * 34;
    for (const [i, z] of [-20, -12, -4].entries()) {
      box(
        'recessed entry canopy',
        [wall - side * 0.65, 2.85, z],
        [1.3, 0.13, 3.8],
        i % 2 ? brass : canvas,
      );
      for (const dz of [-1.7, 1.7]) {
        box(
          'entry stone jamb',
          [wall - side * 0.035, 1.3, z + dz],
          [0.07, 2.6, 0.18],
          stone,
        );
        box(
          'bronze facade lantern',
          [wall - side * 0.12, 2.05, z + dz],
          [0.24, 0.58, 0.17],
          brass,
        );
        box(
          'shielded lamp face',
          [wall - side * 0.25, 2.05, z + dz],
          [0.025, 0.4, 0.105],
          warm,
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      box(
        'roof plant housing',
        [side * 43, height + 0.65, -20 + i * 7],
        [3.4, 1.3, 2.2],
        dark,
      );
      for (let j = 0; j < 4; j++)
        box(
          'roof plant louvre',
          [side * 41.25, height + 0.22 + j * 0.24, -20 + i * 7],
          [0.06, 0.08, 1.8],
          brass,
        );
    }
  }
  const meshes = [...batches].map(([material, batch]) => {
    const merged = B.Mesh.MergeMeshes(
      batch,
      true,
      true,
      undefined,
      false,
      false,
    )!;
    merged.name = 'plaza frontage batch ' + material.name;
    merged.material = material;
    merged.isPickable = false;
    merged.receiveShadows = true;
    merged.freezeWorldMatrix();
    return merged;
  });
  return {
    meshes,
    dispose() {
      meshes.forEach((m) => m.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
