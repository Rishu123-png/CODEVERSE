import * as B from '../babylon';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Light } from '@babylonjs/core/Lights/light';

export const ACADEMY_LAYER = 0x20000000;

/** Isolated indoor 3D space for CodeVerse HQ Academy & Safe-House Garage.
 * Same camera/layer pattern as CharacterHome so world geometry stays untouched. */
export function createAcademyInterior(
  scene: B.Scene,
  canvas: HTMLCanvasElement,
) {
  const root = new B.TransformNode('codeverse-academy-hq', scene);
  const materials: B.Material[] = [];

  const pbr = (
    name: string,
    color: string,
    roughness: number,
    metallic = 0.2,
    emissive?: string,
  ) => {
    const m = new B.PBRMaterial(`acad-${name}`, scene);
    m.albedoColor = B.Color3.FromHexString(color);
    m.roughness = roughness;
    m.metallic = metallic;
    if (emissive) m.emissiveColor = B.Color3.FromHexString(emissive);
    materials.push(m);
    return m;
  };

  const floorMat = pbr('floor', '#111a26', 0.22, 0.55);
  const wallMat = pbr('wall', '#172334', 0.65, 0.15);
  const neonCyan = pbr('cyan', '#00e5ff', 0.2, 0, '#00c8ff');
  const neonCoral = pbr('coral', '#ff4f9a', 0.2, 0, '#ff2d85');
  const deskMat = pbr('desk', '#202f44', 0.38, 0.6);

  const box = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: B.Material,
  ) => {
    const mesh = B.MeshBuilder.CreateBox(
      `acad-${name}`,
      { width: w, height: h, depth: d },
      scene,
    );
    mesh.position.set(x, y, z);
    mesh.parent = root;
    mesh.material = mat;
    mesh.layerMask = ACADEMY_LAYER;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    return mesh;
  };

  // Floor + perimeter walls + glowing Vice strips
  box('floor', 0, -0.05, 0, 18, 0.1, 16, floorMat);
  box('rear-wall', 0, 2.2, 6.2, 18, 4.4, 0.2, wallMat);
  box('left-wall', -8.8, 2.2, 0, 0.2, 4.4, 14, wallMat);
  box('right-wall', 8.8, 2.2, 0, 0.2, 4.4, 14, wallMat);
  box('neon-beam-cyan', 0, 3.9, 6.05, 16, 0.08, 0.08, neonCyan);
  box('neon-beam-coral', 0, 0.06, 6.05, 16, 0.08, 0.08, neonCoral);

  // 4 Interactive Beginner Learning Pods along left & center arc
  const podCoords = [
    [-4.6, 2.4],
    [-1.8, 3.6],
    [1.8, 3.6],
    [4.8, 2.4],
  ];
  podCoords.forEach(([px, pz], idx) => {
    box(`pod-desk-${idx}`, px, 0.55, pz, 1.5, 0.9, 0.9, deskMat);
    box(
      `pod-screen-${idx}`,
      px,
      1.32,
      pz + 0.18,
      1.15,
      0.66,
      0.06,
      idx % 2 === 0 ? neonCyan : neonCoral,
    );
  });

  // Safe-house garage showcase platform on the right wing
  const pad = B.MeshBuilder.CreateCylinder(
    'acad-garage-pad',
    { diameter: 4.4, height: 0.08, tessellation: 28 },
    scene,
  );
  pad.position.set(5.4, 0.04, -1.6);
  pad.parent = root;
  pad.material = deskMat;
  pad.layerMask = ACADEMY_LAYER;
  pad.isPickable = false;

  const padRing = B.MeshBuilder.CreateTorus(
    'acad-garage-ring',
    { diameter: 4.55, thickness: 0.06, tessellation: 32 },
    scene,
  );
  padRing.position.set(5.4, 0.09, -1.6);
  padRing.parent = root;
  padRing.material = neonCyan;
  padRing.layerMask = ACADEMY_LAYER;
  padRing.isPickable = false;

  const camera = new B.ArcRotateCamera(
    'academy-hq-camera',
    -Math.PI / 2,
    1.32,
    9.2,
    new B.Vector3(0, 1.15, 1.2),
    scene,
  );
  camera.layerMask = ACADEMY_LAYER;
  camera.minZ = 0.1;
  camera.lowerRadiusLimit = 4.5;
  camera.upperRadiusLimit = 12;
  camera.lowerBetaLimit = 0.55;
  camera.upperBetaLimit = 1.52;
  camera.panningSensibility = 0;

  const ambient = new B.HemisphericLight(
    'acad-ambient',
    new B.Vector3(0, 1, 0),
    scene,
  );
  ambient.intensity = 0.72;
  ambient.diffuse = B.Color3.FromHexString('#c6ecff');
  ambient.groundColor = B.Color3.FromHexString('#28162c');
  ambient.includeOnlyWithLayerMask = ACADEMY_LAYER;

  const key = new B.DirectionalLight(
    'acad-key',
    new B.Vector3(-0.35, -1, -0.6),
    scene,
  );
  key.intensity = 1.45;
  key.diffuse = B.Color3.FromHexString('#ffd9f0');
  key.includeOnlyWithLayerMask = ACADEMY_LAYER;

  let previous: Camera | null = null;
  const savedLights = new Map<Light, { mask: number; enabled: boolean }>();

  root.setEnabled(false);
  ambient.setEnabled(false);
  key.setEnabled(false);

  return {
    open() {
      if (previous) return;
      previous = scene.activeCamera;
      for (const l of scene.lights) {
        if (l !== ambient && l !== key) {
          savedLights.set(l, {
            mask: l.excludeWithLayerMask,
            enabled: l.isEnabled(),
          });
          l.excludeWithLayerMask |= ACADEMY_LAYER;
          l.setEnabled(false);
        }
      }
      root.setEnabled(true);
      ambient.setEnabled(true);
      key.setEnabled(true);
      scene.activeCamera = camera;
      camera.attachControl(canvas, true);
    },
    focusPod(index: number) {
      const targetX = podCoords[index]?.[0] ?? 0;
      camera.target.set(targetX * 0.45, 1.15, 1.8);
      camera.alpha = -Math.PI / 2 + targetX * 0.06;
    },
    close() {
      camera.detachControl();
      root.setEnabled(false);
      ambient.setEnabled(false);
      key.setEnabled(false);
      if (previous) scene.activeCamera = previous;
      previous = null;
      for (const [l, s] of savedLights) {
        l.excludeWithLayerMask = s.mask;
        l.setEnabled(s.enabled);
      }
      savedLights.clear();
    },
    dispose() {
      this.close();
      camera.dispose();
      ambient.dispose();
      key.dispose();
      root.dispose();
      materials.forEach((m) => m.dispose(false, true));
    },
  };
}
