import * as B from './babylon';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { CharacterAppearance } from './characterCatalog';
import type { CharacterInstance } from './characterSystem';
/** The fitted file retains each destination body's exact joint order/bind space.
 * Meshes borrow cached geometry/materials, but use the live character's skeleton.
 * No second animation rig is instantiated per item. */
export function fitWardrobe(
  source: AssetContainer,
  instance: CharacterInstance,
  appearance: CharacterAppearance,
  layer: number,
) {
  const body = instance.meshes.find((m) =>
    /_body$/.test(m.material?.name ?? ''),
  ) as B.Mesh | undefined;
  if (!body?.skeleton) throw Error('Missing supported body rig');
  const prefix = appearance.outfit + ':';
  const pants = appearance.lower === 'cargo',
    shoes = appearance.shoes === 'chelsea';
  const variants = source.meshes.filter((m) => m.name.startsWith(prefix));
  if (!variants.length) throw Error('No verified fit for this body');
  const owned: B.Mesh[] = [];
  const mask = pants
    ? shoes
      ? 'base-cargo-boots'
      : 'base-cargo'
    : shoes
      ? 'base-boots'
      : '';
  if (mask) {
    const mesh = variants.find((m) => m.name === prefix + mask) as
      B.Mesh | undefined;
    if (!mesh?.geometry) throw Error('Missing garment coverage mask');
    mesh.geometry.applyToMesh(body);
  }
  try {
    for (const mesh of variants) {
      const kind = mesh.name.slice(prefix.length);
      if (!(
        (appearance.upper === 'utility-vest' && kind === 'vest') ||
        (pants && kind.startsWith('cargo-')) ||
        (shoes && kind.startsWith('boots-'))
      ))
        continue;
      const copy = (mesh as B.Mesh).clone(
        (layer === 0x10000000 ? 'home-wear:' : 'player-wear:') + kind,
        body.parent,
        true,
      );
      if (!copy) throw Error('Could not clone fitted garment');
      owned.push(copy);
      copy.skeleton = body.skeleton;
      copy.setEnabled(true);
      copy.isVisible = true;
      copy.isPickable = false;
      copy.receiveShadows = true;
      copy.layerMask = layer;
    }
    const dispose = instance.dispose;
    instance.meshes.push(...owned);
    instance.dispose = () => {
      owned.forEach((m) => m.dispose(false, false));
      dispose();
    };
  } catch (error) {
    owned.forEach((m) => m.dispose(false, false));
    throw error;
  }
}
export function isHeadAccessory(mesh: AbstractMesh) {
  return (
    /_head|_opacity/.test(mesh.material?.name ?? '') ||
    /(?:player-cap:|player-glasses:)/.test(mesh.name)
  );
}
