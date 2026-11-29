import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import type { AssetContainer } from '@babylonjs/core/assetContainer';

/** Only the byte-identical authored atlas inputs are eligible. Asset tests
 * verify their embedded image bytes across chunks. Never deduplicate unrelated
 * imported character/vehicle textures by a generic material or image name. */
export function sharedCityTexture(name: string) {
  return (
    /^(stone|basalt|asphalt|timber|bark|grass) original (color|normal|rough)$/.test(
      name,
    ) || /^original shop sign \d+$/.test(name)
  );
}
const slots = ['albedoTexture', 'bumpTexture', 'metallicTexture'] as const;
function identity(t: BaseTexture) {
  // Babylon normally replaces Texture.name with the material/slot label.
  // The glTF image name survives on InternalTexture.label, not Texture.name.
  const label = t.getInternalTexture()?.label ?? '';
  return sharedCityTexture(label)
    ? label
    : sharedCityTexture(t.name)
      ? t.name
      : undefined;
}
function key(t: BaseTexture) {
  const size = t.getSize();
  return [
    identity(t),
    size.width,
    size.height,
    t.gammaSpace,
    t.coordinatesIndex,
    t.coordinatesMode,
    t.wrapU,
    t.wrapV,
    t.anisotropicFilteringLevel,
    t.getInternalTexture()?.samplingMode,
    t.getTextureMatrix().asArray().join(','),
  ].join('|');
}
/** Own shared textures for the scene lifetime, independently of streamed
 * containers. Otherwise retiring the first district disposes a neighbouring
 * district's texture. No change to close-range resolution/material quality. */
export class CityTexturePool {
  private textures = new Map<string, BaseTexture>();
  private reused = 0;
  constructor(private scene: Scene) {
    for (const t of scene.textures)
      if (identity(t)) this.textures.set(key(t), t);
  }
  adopt(container: AssetContainer) {
    const replaced = new Set<BaseTexture>();
    for (const m of container.materials) {
      if (!(m instanceof PBRMaterial)) continue;
      for (const slot of slots) {
        const original = m[slot];
        if (!original || !identity(original)) continue;
        const id = key(original),
          shared = this.textures.get(id);
        if (shared && shared !== original) {
          m[slot] = shared;
          replaced.add(original);
          this.reused++;
        } else this.textures.set(id, original);
      }
    }
    const retained = new Set(this.textures.values());
    for (const t of retained)
      if (!this.scene.textures.includes(t)) this.scene.addTexture(t);
    // Promoted textures stay on scene.textures, not a disposable district.
    container.textures = container.textures.filter(
      (t) => !retained.has(t) && !replaced.has(t),
    );
    for (const t of replaced)
      if (
        !retained.has(t) &&
        !container.materials.some((m) => m.getActiveTextures().includes(t))
      )
        t.dispose();
  }
  diagnostics() {
    return { uniqueAtlases: this.textures.size, reusedSlots: this.reused };
  }
}
