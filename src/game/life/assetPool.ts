import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type * as B from '../babylon';
import { loadingStage } from '../../graphics/loadingProgress';
import { loadStreamedAsset } from '../streamedAsset';

export interface LoadedLifeAssets {
  carAsset: AssetContainer;
  suvAsset: AssetContainer;
  hatchAsset: AssetContainer;
  residentAssets: AssetContainer[];
  libraryResidents: AssetContainer[];
  optionalResidentNames: Map<AssetContainer, string>;
  unavailableOptionalResidents: string[];
  sources: AssetContainer[];
  startDeferredLoads: (onLoaded: () => void) => void;
}

/** Parallel core boot + background streaming of extra outfit variants so boot doesn't stall on 20+ MB. */
export async function loadLifeAssetPool(
  scene: B.Scene,
  signal: AbortSignal,
  isDisposed: () => boolean,
): Promise<LoadedLifeAssets> {
  const sources: AssetContainer[] = [];
  let loadedCore = 0;
  const loadCore = async (url: string) => {
    const asset = await loadStreamedAsset(url, scene, signal);
    sources.push(asset);
    loadedCore++;
    loadingStage('Resident and vehicle bundles', loadedCore, 5);
    return asset;
  };

  // Load essential starter vehicles + 2 core pedestrians in parallel
  const [carAsset, suvAsset, hatchAsset, pedMain, pedAlt] = await Promise.all([
    loadCore('/assets/city/concept-car.glb'),
    loadCore('/assets/city/touring-suv.glb'),
    loadCore('/assets/city/metro-hatch.glb'),
    loadCore('/assets/city/pedestrian-adult-02.glb'),
    loadCore('/assets/city/pedestrian-adult-01.glb'),
  ]);

  const residentAssets: AssetContainer[] = [pedMain, pedAlt];
  const libraryResidents: AssetContainer[] = [];
  const optionalResidentNames = new Map<AssetContainer, string>();
  const unavailableOptionalResidents: string[] = [];

  const tintNeutralBody = (asset: AssetContainer) => {
    for (const m of asset.materials) {
      if ('albedoColor' in m && m.name.includes('body')) {
        (m as B.PBRMaterial).albedoColor.set(1, 1, 1);
      }
    }
  };

  let deferredStarted = false;
  const startDeferredLoads = (onLoaded: () => void) => {
    if (deferredStarted || signal.aborted || isDisposed()) return;
    deferredStarted = true;

    const extraCityPeds = [
      '/assets/city/pedestrian-adult-04.glb',
      '/assets/city/pedestrian-adult-08.glb',
      '/assets/city/pedestrian-adult-07.glb',
    ];
    for (const url of extraCityPeds) {
      void loadStreamedAsset(url, scene, signal)
        .then((asset) => {
          if (signal.aborted || isDisposed() || scene.isDisposed) {
            asset.dispose();
            return;
          }
          tintNeutralBody(asset);
          sources.push(asset);
          residentAssets.push(asset);
          onLoaded();
        })
        .catch(() => {
          /* keep smooth gameplay if optional variant fails */
        });
    }

    for (const name of [
      'older-man-in-overcoat',
      'grandmother-in-knitted-shawl',
      'retired-gardener',
    ]) {
      void loadStreamedAsset(`/assets/library/${name}.glb`, scene, signal)
        .then((asset) => {
          if (signal.aborted || isDisposed() || scene.isDisposed) {
            asset.dispose();
            return;
          }
          const names = asset.skeletons[0]?.bones.map((b) => b.name) ?? [];
          if (
            asset.skeletons.length !== 1 ||
            names.length !== 17 ||
            !names.includes('Hand_R') ||
            !['Idle', 'Walk', 'Run'].every((n) =>
              asset.animationGroups.some((g) => g.name === n),
            )
          ) {
            asset.dispose();
            unavailableOptionalResidents.push(name);
            return;
          }
          tintNeutralBody(asset);
          sources.push(asset);
          libraryResidents.push(asset);
          residentAssets.push(asset);
          optionalResidentNames.set(asset, name.replaceAll('-', ' '));
          onLoaded();
        })
        .catch(() => {
          unavailableOptionalResidents.push(name);
        });
    }
  };

  return {
    carAsset,
    suvAsset,
    hatchAsset,
    residentAssets,
    libraryResidents,
    optionalResidentNames,
    unavailableOptionalResidents,
    sources,
    startDeferredLoads,
  };
}
