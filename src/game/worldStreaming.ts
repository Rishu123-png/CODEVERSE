import { loadStreamedAsset } from './streamedAsset';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import * as B from './babylon';
import { CityTexturePool } from './cityTextures';
// The resident core is compressed too; configure before any asset loading.
MeshoptCompression.Configuration = {
  decoder: { url: '/assets/decoders/meshopt_decoder.js' },
};
import type { AssetContainer } from '@babylonjs/core/assetContainer';
export interface ChunkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface WorldChunk {
  id: string;
  url: string;
  bytes: number;
  lodUrl: string;
  lodBytes: number;
  bounds: ChunkBounds;
  proxies: { x: number; z: number; w: number; d: number; h: number }[];
}
export function chunkDistance(p: { x: number; z: number }, b: ChunkBounds) {
  return Math.hypot(
    Math.max(b.minX - p.x, 0, p.x - b.maxX),
    Math.max(b.minZ - p.z, 0, p.z - b.maxZ),
  );
}
/** Babylon Vector3 stores _x/_z internally; spreading it loses public x/z getters. */
export function streamingFocus(p: { x: number; z: number }) {
  return { x: p.x, z: p.z };
}
export function chunkWanted(distance: number, resident: boolean) {
  return distance < (resident ? 205 : 135);
}
/** Serialized async district loading, hysteretic eviction, shared-data collision
 * remains resident. Derived facade LODs are distant-only, replaced by authored detail.
 * No placeholder can be mistaken for a near building after a successful load.
 */
export async function createWorldStreaming(
  scene: B.Scene,
  signal: AbortSignal,
  add: (c: AssetContainer) => void,
  remove: (c: AssetContainer) => void,
) {
  const response = await fetch('/assets/city/world-manifest.json', { signal });
  if (!response.ok) throw new Error('World manifest unavailable');
  const chunks = (await response.json()) as WorldChunk[];
  const texturePool = new CityTexturePool(scene);
  const resident = new Map<string, AssetContainer>(),
    failed = new Set<string>();
  let busy = false,
    disposed = false;
  // Real facade-bearing LODs derived offline from each authored district. These
  // replace the rejected blank box placeholders; detailed rooms stream near.
  const proxies = new Map<string, AssetContainer>();
  const loadLOD = async (c: WorldChunk) => {
    const lod = await loadStreamedAsset(c.lodUrl, scene, signal);
    if (disposed || signal.aborted) {
      lod.dispose();
      for (const p of proxies.values()) p.dispose();
      throw new DOMException('Cancelled', 'AbortError');
    }
    texturePool.adopt(lod);
    lod.addAllToScene();
    for (const m of lod.meshes) {
      m.isPickable = false;
      m.receiveShadows = true;
      m.freezeWorldMatrix();
    }
    proxies.set(c.id, lod);
  };
  for (const c of chunks)
    if (chunkDistance({ x: 0, z: 18 }, c.bounds) < 300) await loadLOD(c);
  const showLOD = (id: string, visible: boolean) =>
    proxies.get(id)?.meshes.forEach((m) => m.setEnabled(visible));
  const update = async (p: { x: number; z: number }) => {
    if (disposed || signal.aborted || busy) return;
    busy = true;
    try {
      for (const c of [...chunks].sort(
        (a, b) => chunkDistance(p, a.bounds) - chunkDistance(p, b.bounds),
      )) {
        const container = resident.get(c.id),
          distance = chunkDistance(p, c.bounds);
        if (!proxies.has(c.id) && distance < 300 && !failed.has(c.id)) {
          try {
            await loadLOD(c);
          } catch (error) {
            if (disposed || signal.aborted) return;
            failed.add(c.id);
            console.error('District LOD failed', c.id, error);
            window.dispatchEvent(
              new CustomEvent('codeverse:stream-error', { detail: c.id }),
            );
          }
        }
        if (disposed || signal.aborted) return;
        if (proxies.has(c.id) && distance > 370 && !container) {
          proxies.get(c.id)!.dispose();
          proxies.delete(c.id);
        }
        if (container && !chunkWanted(distance, true)) {
          remove(container);
          container.dispose();
          resident.delete(c.id);
          showLOD(c.id, true);
        } else if (
          !container &&
          !failed.has(c.id) &&
          chunkWanted(distance, false)
        ) {
          try {
            const loaded = await loadStreamedAsset(c.url, scene, signal);
            if (disposed || signal.aborted) {
              loaded.dispose();
              return;
            }
            texturePool.adopt(loaded);
            loaded.addAllToScene();
            add(loaded);
            resident.set(c.id, loaded);
            showLOD(c.id, false);
          } catch (error) {
            failed.add(c.id);
            console.error('District load failed', c.id, error);
            window.dispatchEvent(
              new CustomEvent('codeverse:stream-error', { detail: c.id }),
            );
          }
        }
      }
    } finally {
      busy = false;
    }
  };
  let active: Promise<void> | undefined;
  const request = (p: { x: number; z: number }) => {
    if (active) return active;
    active = update(streamingFocus(p)).finally(() => {
      active = undefined;
    });
    return active;
  };
  return {
    prime: async (p: { x: number; z: number }) => {
      await active;
      await request(p);
    },
    update: (p: { x: number; z: number }) => {
      void request(p);
    },
    diagnostics: () => ({
      busy,
      sharedTextures: texturePool.diagnostics(),
      lodPackagedBytes: chunks.reduce((s, c) => s + c.lodBytes, 0),
      resident: [...resident.keys()],
      distant: [...proxies.keys()],
      failed: [...failed],
      residentPackagedBytes: chunks
        .filter((c) => resident.has(c.id))
        .reduce((s, c) => s + c.bytes, 0),
    }),
    dispose() {
      disposed = true;
      for (const c of resident.values()) {
        remove(c);
        c.dispose();
      }
      resident.clear();
      for (const lod of proxies.values()) lod.dispose();
    },
  };
}
