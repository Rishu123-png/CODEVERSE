import * as B from './babylon';
import type { Camera } from '@babylonjs/core/Cameras/camera';
export const HOME_LAYER = 0x10000000;
/** Same scene/engine and character pipeline; only the camera/layer changes.
 * Gameplay stays paused and the physical player never leaves their world position. */
export function createCharacterHome(scene: B.Scene, canvas: HTMLCanvasElement) {
  const root = new B.TransformNode('character-home', scene);
  const materials: B.PBRMaterial[] = [];
  const mat = (
    name: string,
    color: string,
    roughness: number,
    metallic = 0,
  ) => {
    const m = new B.PBRMaterial('home ' + name, scene);
    m.albedoColor = B.Color3.FromHexString(color);
    m.roughness = roughness;
    m.metallic = metallic;
    materials.push(m);
    return m;
  };
  const stone = mat('limestone', '#a59c8c', 0.7),
    wood = mat('smoked oak', '#302c29', 0.65),
    fabric = mat('woven upholstery', '#606b67', 0.94),
    metal = mat('brushed brass', '#96815a', 0.32, 0.72),
    panel = mat('warm plaster', '#404d53', 0.84);
  if (typeof document !== 'undefined') {
    stone.albedoTexture = new B.Texture(
      '/assets/characters/studio-stone.jpg',
      scene,
    );
    (stone.albedoTexture as B.Texture).uScale = 8;
    (stone.albedoTexture as B.Texture).vScale = 8;
    wood.albedoTexture = new B.Texture(
      '/assets/characters/studio-oak.jpg',
      scene,
    );
    (wood.albedoTexture as B.Texture).uScale = 2;
    (wood.albedoTexture as B.Texture).vScale = 4;
  }
  const box = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: B.PBRMaterial,
  ) => {
    const mesh = B.MeshBuilder.CreateBox(
      'home ' + name,
      { width: w, height: h, depth: d },
      scene,
    );
    mesh.position.set(
      x,
      y,
      -(name === 'floor' || name === 'rug' ? z : z + 2.8),
    );
    mesh.parent = root;
    mesh.material = m;
    mesh.layerMask = HOME_LAYER;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    return mesh;
  };
  box('floor', 0, -0.09, 0, 18, 0.16, 20, stone);
  box('rear wall', 0, 2, 5.7, 14, 4, 0.14, panel);
  // Keep every opaque wall beyond the maximum orbit radius.
  box('backdrop recess', 0, 1.65, 5.55, 3.8, 3.1, 0.12, wood);
  box('wardrobe backing', -2.6, 1.5, 2.48, 2.3, 3, 0.2, wood);
  for (let x = -3.65; x < -1.4; x += 0.18)
    box('oak slat', x, 1.5, 2.32, 0.07, 3, 0.09, wood);
  box('wardrobe rail', -2.6, 2.45, 2.1, 2, 0.025, 0.03, metal);
  for (let i = 0; i < 4; i++) {
    box('folded garment', -3.2 + i * 0.42, 0.55, 2, 0.32, 0.1, 0.5, fabric);
    box('cabinet shelf', -2.6, 0.43 + i * 0.6, 2.05, 2.1, 0.035, 0.7, wood);
  }
  box('mirror surround', 2.8, 1.5, 2.54, 1.5, 2.5, 0.1, metal);
  // Smoked architectural panel, not a fake live mirror or extra reflection pass.
  box(
    'smoked panel',
    2.8,
    1.5,
    2.47,
    1.36,
    2.36,
    0.035,
    mat('smoked glass', '#343d42', 0.22, 0.8),
  );
  box('bench seat', 2.3, 0.48, 0.7, 1.8, 0.22, 0.72, fabric);
  for (const x of [1.6, 3])
    for (const z of [0.48, 0.92])
      box('bench leg', x, 0.22, z, 0.055, 0.44, 0.055, metal);
  box('rug', 0, 0.006, 0, 2.2, 0.012, 2.4, mat('rug', '#605b51', 1));
  for (let i = 0; i < 3; i++)
    box('wall relief', 0.7 + i * 0.12, 1.7, 2.5, 0.035, 1.45, 0.07, metal);
  const camera = new B.ArcRotateCamera(
    'wardrobe-preview',
    Math.PI / 2,
    1.36,
    3.65,
    new B.Vector3(0, 0.95, 0),
    scene,
  );
  camera.layerMask = HOME_LAYER;
  camera.minZ = 0.05;
  camera.lowerRadiusLimit = 2;
  camera.upperRadiusLimit = 3.9;
  camera.lowerBetaLimit = 0.65;
  camera.upperBetaLimit = 1.6;
  camera.fov = 0.64;
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
  camera.panningSensibility = 0;
  const ambient = new B.HemisphericLight(
    'home softbox',
    new B.Vector3(0, 1, 1),
    scene,
  );
  ambient.intensity = 0.42;
  ambient.groundColor = B.Color3.FromHexString('#655a50');
  ambient.includeOnlyWithLayerMask = HOME_LAYER;
  const key = new B.DirectionalLight(
    'home key',
    new B.Vector3(-0.5, -1, -1),
    scene,
  );
  key.position.set(2, 4, 3);
  key.intensity = 1.8;
  key.diffuse = B.Color3.FromHexString('#fff1dd');
  key.includeOnlyWithLayerMask = HOME_LAYER;
  const rim = new B.DirectionalLight(
    'home cool rim',
    new B.Vector3(0.6, -0.35, 1),
    scene,
  );
  rim.diffuse = B.Color3.FromHexString('#aac9df');
  rim.intensity = 0.85;
  rim.includeOnlyWithLayerMask = HOME_LAYER;
  const cove = mat('cove diffuser', '#dfccb0', 0.6);
  cove.emissiveColor = B.Color3.FromHexString('#edc995').scale(0.7);
  for (const x of [-2.2, 2.2])
    box('vertical light seam', x, 1.7, 2.52, 0.025, 2.9, 0.03, cove);
  box('cove light', 0, 3.48, 2.4, 8.5, 0.035, 0.06, cove);
  const shadow = new B.ShadowGenerator(1024, key);
  shadow.usePercentageCloserFiltering = true;
  shadow.bias = 0.0003;
  key.shadowMinZ = 0.1;
  key.shadowMaxZ = 12;
  let previous: Camera | null = null;
  const excluded = new Map<
    B.HemisphericLight | B.DirectionalLight,
    { mask: number; enabled: boolean }
  >();
  const framing = scene.onBeforeAnimationsObservable.add(() => {
    if (!previous) return;
    const engine = scene.getEngine(),
      width = engine.getRenderWidth();
    const panelWidth = width <= 680 ? width * 0.45 + 16 : 424;
    camera.targetScreenOffset.x =
      -Math.min(0.58, panelWidth / width) *
      camera.radius *
      Math.tan(camera.fov / 2) *
      engine.getAspectRatio(camera);
  });
  root.setEnabled(false);
  ambient.setEnabled(false);
  key.setEnabled(false);
  rim.setEnabled(false);
  return {
    root,
    camera,
    shadow,
    open() {
      if (previous) return;
      previous = scene.activeCamera;
      for (const light of scene.lights)
        if (light !== ambient && light !== key && light !== rim) {
          excluded.set(light as B.DirectionalLight, {
            mask: light.excludeWithLayerMask,
            enabled: light.isEnabled(),
          });
          light.excludeWithLayerMask |= HOME_LAYER;
          // Do not keep rendering the world's sun shadow map behind a fitting room.
          light.setEnabled(false);
        }
      root.setEnabled(true);
      ambient.setEnabled(true);
      key.setEnabled(true);
      rim.setEnabled(true);
      scene.activeCamera = camera;
      camera.attachControl(canvas, true);
    },
    rotate(value: number) {
      camera.alpha = value;
    },
    close() {
      camera.detachControl();
      root.setEnabled(false);
      ambient.setEnabled(false);
      key.setEnabled(false);
      rim.setEnabled(false);
      if (previous) scene.activeCamera = previous;
      previous = null;
      for (const [light, saved] of excluded) {
        light.excludeWithLayerMask = saved.mask;
        light.setEnabled(saved.enabled);
      }
      excluded.clear();
    },
    dispose() {
      this.close();
      scene.onBeforeAnimationsObservable.remove(framing);
      shadow.dispose();
      camera.dispose();
      ambient.dispose();
      key.dispose();
      rim.dispose();
      root.dispose();
      materials.forEach((m) => m.dispose(false, true));
    },
  };
}
