import * as B from './babylon';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import {
  CHARACTER_OUTFITS,
  readAppearance,
  saveAppearance,
  validateAppearance,
  type CharacterAppearance,
  type CharacterCommand,
  type CharacterReply,
} from './characterCatalog';
import { fitWardrobe, isHeadAccessory } from './characterWardrobe';
import { createCharacterHome, HOME_LAYER } from './characterHome';
import { loadStreamedAsset } from './streamedAsset';
export interface CharacterInstance {
  rootNodes: B.TransformNode[];
  meshes: AbstractMesh[];
  animationGroups: AnimationGroup[];
  dispose(): void;
}
/** Shared sources own immutable textures. Copies own only roots/rigs/clips.
 * Root detachment is synchronous and restored even if cloning throws. */
export function copyCharacter(
  source: AssetContainer,
  name: string,
): CharacterInstance {
  const parents = source.rootNodes.map((n) => n.parent);
  let copy: ReturnType<AssetContainer['instantiateModelsToScene']>;
  try {
    source.rootNodes.forEach((n) => (n.parent = null));
    copy = source.instantiateModelsToScene((n) => `${name}:${n}`, false, {
      doNotInstantiate: false,
    });
  } finally {
    source.rootNodes.forEach((n, i) => (n.parent = parents[i]));
  }
  copy.rootNodes.forEach((n) => n.setEnabled(true));
  const meshes = copy.rootNodes.flatMap((n) =>
    (n as B.TransformNode).getChildMeshes(),
  );
  for (const g of copy.animationGroups) {
    g.name = g.name.slice(name.length + 1);
    g.stop();
    g.enableBlending = true;
    g.blendingSpeed = 0.1;
  }
  return {
    rootNodes: copy.rootNodes as B.TransformNode[],
    meshes,
    animationGroups: copy.animationGroups,
    dispose: () => copy.dispose(),
  };
}
/** isVisible is per-instance; InstancedMesh.visibility aliases the source and
 * ignores assignments, which would leave rigid accessories in the cockpit. */
export function setCharacterHeadVisible(
  meshes: AbstractMesh[],
  visible: boolean,
) {
  for (const mesh of meshes)
    if (isHeadAccessory(mesh)) mesh.isVisible = visible;
}
function posedFaceBounds(mesh: AbstractMesh, space: B.TransformNode) {
  mesh.computeWorldMatrix(true);
  space.computeWorldMatrix(true);
  mesh.skeleton?.prepare();
  const data = mesh.getPositionData(true, true);
  if (!data) throw Error('Missing fitted face positions');
  const min = new B.Vector3(Infinity, Infinity, Infinity),
    max = new B.Vector3(-Infinity, -Infinity, -Infinity);
  const worldToSpace = space.getWorldMatrix().clone().invert();
  for (let i = 0; i < data.length; i += 3) {
    const world = B.Vector3.TransformCoordinates(
      new B.Vector3(data[i], data[i + 1], data[i + 2]),
      mesh.getWorldMatrix(),
    );
    const p = B.Vector3.TransformCoordinates(world, worldToSpace);
    min.minimizeInPlace(p);
    max.maximizeInPlace(p);
  }
  return { min, max };
}
export function createCharacterSystem(
  scene: B.Scene,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  sourceFor: (
    key: (typeof CHARACTER_OUTFITS)[number]['source'],
  ) => AssetContainer,
  playerRoot: B.TransformNode,
  initial: AssetContainer,
  shadow: B.ShadowGenerator,
  apply: (instance: CharacterInstance) => void,
) {
  // Keep authored albedo/normal maps and shared texture ownership. Skin gets
  // a softer dielectric highlight rather than the cloth's matte response.
  for (const key of ['hero', 'adult01', 'adult04', 'adult07'] as const)
    for (const material of sourceFor(key).materials)
      if (material instanceof B.PBRMaterial && /_head$/.test(material.name)) {
        material.metallic = 0;
        material.roughness = material.metallicTexture ? 1 : 0.58;
        material.subSurface.isTranslucencyEnabled = true;
        material.subSurface.translucencyIntensity = 0.045;
        material.subSurface.maximumThickness = 0.015;
        if (material.bumpTexture) material.bumpTexture.level = 0.7;
      }
  for (const key of ['hero', 'adult01', 'adult04', 'adult07'] as const)
    for (const material of sourceFor(key).materials)
      if (
        material instanceof B.PBRMaterial &&
        /_opacity$/.test(material.name)
      ) {
        material.roughness = 0.72;
        material.environmentIntensity = 0.7;
        material.alphaCutOff = 0.38;
      }
  const home = createCharacterHome(scene, canvas);
  let disposed = false,
    version = 0,
    opened = false,
    current: CharacterInstance | undefined,
    preview: CharacterInstance | undefined;
  let applied: CharacterAppearance = { outfit: 'male-default', cap: false };
  let capSource: AssetContainer | undefined,
    capPending: Promise<AssetContainer> | undefined;
  const abort = new AbortController();
  const onAbort = () => abort.abort();
  signal.addEventListener('abort', onAbort, { once: true });
  if (signal.aborted) onAbort();
  const extraSources = new Map<string, AssetContainer>();
  const extraPending = new Map<string, Promise<AssetContainer>>();
  const extra = (file: string) => {
    const ready = extraSources.get(file);
    if (ready) return Promise.resolve(ready);
    const pending = extraPending.get(file);
    if (pending) return pending;
    const request = loadStreamedAsset(
      '/assets/characters/' + file,
      scene,
      abort.signal,
    )
      .then((asset) => {
        extraSources.set(file, asset);
        return asset;
      })
      .finally(() => extraPending.delete(file));
    extraPending.set(file, request);
    return request;
  };
  const getCap = () =>
    capSource
      ? Promise.resolve(capSource)
      : (capPending ??= loadStreamedAsset(
          '/assets/characters/graduation-cap.glb',
          scene,
          abort.signal,
        )
          .then((c) => (capSource = c))
          .finally(() => (capPending = undefined)));
  const build = async (
    appearance: CharacterAppearance,
    forPreview: boolean,
  ): Promise<CharacterInstance> => {
    const preset = CHARACTER_OUTFITS.find((o) => o.id === appearance.outfit)!;
    const source = sourceFor(preset.source);
    for (const name of ['Idle', 'Walk', 'Run', 'Sit', 'SitUrban', 'SitBench'])
      if (!source.animationGroups.some((g) => g.name === name))
        throw Error('Missing compatible motion: ' + name);
    // Finish fallible work before allocating a new rig or replacing a working character.
    const [capAsset, wearAsset, glassesAsset] = await Promise.all([
      appearance.cap ? getCap() : undefined,
      appearance.upper || appearance.lower || appearance.shoes
        ? extra('fitted-wardrobe.glb')
        : undefined,
      appearance.glasses ? extra('smart-glasses.glb') : undefined,
    ]);
    if (disposed || abort.signal.aborted)
      throw new DOMException('Cancelled', 'AbortError');
    const instance = copyCharacter(
      source,
      forPreview ? 'home-avatar' : 'player-avatar',
    );
    try {
      instance.rootNodes.forEach(
        (n) => (n.parent = forPreview ? home.root : playerRoot),
      );
      for (const mesh of instance.meshes) {
        mesh.layerMask = forPreview ? HOME_LAYER : 0x0fffffff;
        mesh.isPickable = false;
        mesh.receiveShadows = true;
      }
      if (wearAsset)
        fitWardrobe(
          wearAsset,
          instance,
          appearance,
          forPreview ? HOME_LAYER : 0x0fffffff,
        );
      if (glassesAsset) {
        const head = instance.rootNodes
          .flatMap((n) => [n, ...n.getDescendants()])
          .find((n) => n.name.endsWith(':Bip01 Head')) as
          B.TransformNode | undefined;
        const face = instance.meshes.find((m) =>
          /_head$/.test(m.material?.name ?? ''),
        );
        if (!head || !face) throw Error('No fitted glasses anchor');
        head.computeWorldMatrix(true);
        face.computeWorldMatrix(true);
        const space = forPreview ? home.root : playerRoot;
        const bounds = posedFaceBounds(face, space);
        const anchor = B.Vector3.TransformCoordinates(
          new B.Vector3(
            (bounds.min.x + bounds.max.x) / 2,
            // These two source heads have different hair/head extents.
            bounds.max.y -
              (appearance.outfit === 'female-default' ? 0.115 : 0.18),
            bounds.max.z + 0.006,
          ),
          space.getWorldMatrix(),
        );
        const eyewear = copyCharacter(
          glassesAsset,
          forPreview ? 'home-glasses' : 'player-glasses',
        );
        const orientation = head.absoluteRotationQuaternion
          .conjugate()
          .multiply(
            forPreview
              ? B.Quaternion.Identity()
              : B.Quaternion.FromEulerAngles(0, playerRoot.rotation.y, 0),
          );
        const local = B.Vector3.TransformCoordinates(
          anchor,
          head.getWorldMatrix().clone().invert(),
        );
        for (const node of eyewear.rootNodes) {
          node.parent = head;
          node.position.copyFrom(local);
          node.rotationQuaternion = orientation;
          node.scaling.x = ((bounds.max.x - bounds.min.x) * 0.8) / 0.14;
        }
        for (const mesh of eyewear.meshes) {
          mesh.layerMask = forPreview ? HOME_LAYER : 0x0fffffff;
          mesh.isPickable = false;
        }
        instance.meshes.push(...eyewear.meshes);
        const dispose = instance.dispose;
        instance.dispose = () => {
          eyewear.dispose();
          dispose();
        };
      }
      if (capAsset) {
        const head = instance.rootNodes
          .flatMap((n) => [n, ...n.getDescendants()])
          .find((n) => n.name.endsWith(':Bip01 Head')) as
          B.TransformNode | undefined;
        if (!head) throw Error('No verified head attachment');
        head.computeWorldMatrix(true);
        // Cap is authored +Y up in metres. Convert its upright pose into the
        // Rocketbox head's local basis, then let the actual head animation own it.
        const inverse = head.getWorldMatrix().clone().invert();
        const headTop = Math.max(
          ...instance.meshes
            .filter((m) => /_head$|_opacity$/.test(m.material?.name ?? ''))
            .map((m) => {
              m.computeWorldMatrix(true);
              return m.getBoundingInfo().boundingBox.maximumWorld.y;
            }),
        );
        if (!Number.isFinite(headTop))
          throw Error('Missing fitted head bounds');
        const anchor = head.getAbsolutePosition().clone();
        // The source cap's underside is 0.054m above its own origin. Fit to
        // this body's actual head/hair bounds, not an arbitrary floating offset.
        anchor.y = headTop - 0.06;
        const local = B.Vector3.TransformCoordinates(anchor, inverse);
        const orientation = head.absoluteRotationQuaternion
          .conjugate()
          .multiply(
            forPreview
              ? B.Quaternion.Identity()
              : B.Quaternion.FromEulerAngles(0, playerRoot.rotation.y, 0),
          );
        const cap = copyCharacter(
          capAsset,
          forPreview ? 'home-cap' : 'player-cap',
        );
        for (const n of cap.rootNodes) {
          n.parent = head;
          n.position.copyFrom(local);
          n.rotationQuaternion = orientation;
        }
        for (const m of cap.meshes) {
          m.layerMask = forPreview ? HOME_LAYER : 0x0fffffff;
          m.isPickable = false;
        }
        instance.meshes.push(...cap.meshes);
        const dispose = instance.dispose;
        instance.dispose = () => {
          cap.dispose();
          dispose();
        };
      }
      if (forPreview) {
        for (const m of instance.meshes) home.shadow.addShadowCaster(m);
        const idle = instance.animationGroups.find((g) => g.name === 'Idle');
        idle?.start(true);
      }
      return instance;
    } catch (e) {
      instance.dispose();
      throw e;
    }
  };
  const retirePreview = () => {
    if (!preview) return;
    for (const m of preview.meshes) home.shadow.removeShadowCaster(m);
    preview.dispose();
    preview = undefined;
  };
  const replace = async (
    appearance: CharacterAppearance,
    forPreview: boolean,
    token: number,
  ) => {
    if (!forPreview && JSON.stringify(appearance) === JSON.stringify(applied))
      return true;
    const next = await build(appearance, forPreview);
    if (disposed || token !== version) {
      next.dispose();
      return false;
    }
    if (forPreview) {
      retirePreview();
      preview = next;
    } else {
      for (const m of current?.meshes ?? initial.meshes)
        shadow.removeShadowCaster(m);
      if (current) current.dispose();
      else {
        initial.animationGroups.forEach((g) => g.stop());
        initial.rootNodes.forEach((n) => n.setEnabled(false));
      }
      current = next;
      applied = { ...appearance };
      for (const m of next.meshes) shadow.addShadowCaster(m);
      apply(next);
    }
    return true;
  };
  const reply = (detail: CharacterReply) =>
    window.dispatchEvent(
      new CustomEvent('codeverse:character-result', { detail }),
    );
  const command = async (e: Event) => {
    const c = (e as CustomEvent<CharacterCommand>).detail,
      token = ++version;
    try {
      if (c.kind === 'close') {
        opened = false;
        retirePreview();
        home.close();
        reply({ requestId: c.requestId, ok: true });
        return;
      }
      if (c.kind === 'rotate') {
        home.rotate(c.rotation ?? Math.PI / 2);
        reply({ requestId: c.requestId, ok: true });
        return;
      }
      const appearance = validateAppearance(c.appearance ?? readAppearance());
      if (c.kind === 'open') {
        opened = true;
        home.open();
      }
      if (c.kind === 'apply') {
        if (!(await replace(appearance, false, token))) return;
        const saved = saveAppearance(appearance);
        reply({
          requestId: c.requestId,
          ok: true,
          appearance,
          message: saved
            ? 'Character and outfit saved.'
            : 'Equipped for this session; browser storage is unavailable.',
        });
      } else if (opened && (await replace(appearance, true, token)))
        reply({ requestId: c.requestId, ok: true, appearance });
    } catch (e) {
      if (!disposed && token === version)
        reply({
          requestId: c.requestId,
          ok: false,
          message: e instanceof Error ? e.message : String(e),
        });
    }
  };
  const listener = (e: Event) => {
    void command(e);
  };
  window.addEventListener('codeverse:character', listener);
  // Persisted characters are equipped before the first gameplay frame.
  const restore = async () => {
    const saved = readAppearance();
    if (JSON.stringify(saved) !== JSON.stringify(applied)) {
      try {
        await replace(saved, false, ++version);
      } catch (e) {
        console.warn('Saved character unavailable; retained default', e);
      }
    }
  };
  return {
    restore,
    get studioOpen() {
      return opened;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      version++;
      abort.abort();
      signal.removeEventListener('abort', onAbort);
      window.removeEventListener('codeverse:character', listener);
      retirePreview();
      if (current) {
        current.meshes.forEach((m) => shadow.removeShadowCaster(m));
        current.dispose();
      }
      home.dispose();
      capSource?.dispose();
      extraSources.forEach((asset) => asset.dispose());
    },
  };
}
