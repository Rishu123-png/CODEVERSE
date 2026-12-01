import { loadStreamedAsset } from './streamedAsset';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import * as B from './babylon';
import { CityTexturePool } from './cityTextures';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
// The resident core is compressed too; configure before any asset loading.
MeshoptCompression.Configuration = {
  decoder: { url: '/assets/decoders/meshopt_decoder.js' },
};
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
/** Serialized loading, unload-before-load peak-memory bounds, hysteretic eviction.
 * Detail and facade failures are independent. Near resolution is not reduced;
 * recoverable failures keep a working facade until detail can load. */
export async function createWorldStreaming(
  scene: B.Scene,
  signal: AbortSignal,
  add: (c: AssetContainer) => void,
  remove: (c: AssetContainer) => void,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel, { once: true });
  if (signal.aborted) cancel();
  let chunks: WorldChunk[];
  try {
    const response = await fetch('/assets/city/world-manifest.json', {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('World manifest unavailable');
    chunks = (await response.json()) as WorldChunk[];
  } catch (error) {
    signal.removeEventListener('abort', cancel);
    throw error;
  }
  const texturePool = new CityTexturePool(scene);
  const resident = new Map<string, AssetContainer>();
  const proxies = new Map<string, AssetContainer>();
  const failures = new Map<string, { attempts: number; retryAt: number }>();
  let busy = false,
    disposed = false;
  const cancelled = () =>
    disposed || controller.signal.aborted || scene.isDisposed;
  const canTry = (key: string) => {
    const f = failures.get(key);
    return !f || (f.attempts < 4 && performance.now() >= f.retryAt);
  };
  const load = async (c: WorldChunk, detail: boolean) => {
    const key = `${c.id}:${detail ? 'detail' : 'lod'}`;
    if (!canTry(key) || cancelled()) return;
    let loaded: AssetContainer | undefined;
    try {
      loaded = await loadStreamedAsset(
        detail ? c.url : c.lodUrl,
        scene,
        controller.signal,
      );
      if (cancelled()) {
        loaded.dispose();
        return;
      }
      texturePool.adopt(loaded);
      loaded.addAllToScene();
      if (detail) {
        add(loaded);
        resident.set(c.id, loaded);
        // Detail supersedes the fallback; a past facade failure is no longer
        // a failed district. A later eviction gets a fresh facade retry budget.
        failures.delete(`${c.id}:lod`);
      } else {
        for (const m of loaded.meshes) {
          m.isPickable = false;
          m.receiveShadows = true;
          m.freezeWorldMatrix();
        }
        proxies.set(c.id, loaded);
      }
      failures.delete(key);
    } catch (error) {
      if (loaded) {
        if (detail) remove(loaded);
        loaded.dispose();
      }
      if (cancelled()) return;
      // Three automatic retries, exponential backoff, no per-frame request storm.
      const attempts = (failures.get(key)?.attempts ?? 0) + 1;
      failures.set(key, {
        attempts,
        retryAt:
          performance.now() + Math.min(30_000, 1000 * 2 ** (attempts - 1)),
      });
      console.error('District load failed', key, error);
      window.dispatchEvent(
        new CustomEvent('codeverse:stream-error', { detail: key }),
      );
    }
  };
  const update = async (p: { x: number; z: number }) => {
    if (cancelled() || busy) return;
    busy = true;
    try {
      // Retire the old neighbourhood BEFORE loading the new one, rather than
      // briefly retaining two complete neighbourhoods after a long movement.
      for (const c of chunks) {
        const distance = chunkDistance(p, c.bounds),
          container = resident.get(c.id);
        if (container && !chunkWanted(distance, true)) {
          remove(container);
          container.dispose();
          resident.delete(c.id);
        }
        if (proxies.has(c.id) && distance > 370) {
          proxies.get(c.id)!.dispose();
          proxies.delete(c.id);
        }
      }
      for (const c of [...chunks].sort(
        (a, b) => chunkDistance(p, a.bounds) - chunkDistance(p, b.bounds),
      )) {
        if (cancelled()) return;
        const distance = chunkDistance(p, c.bounds);
        if (!resident.has(c.id) && chunkWanted(distance, false))
          await load(c, true);
        if (cancelled()) return;
        // Do not eagerly load an invisible facade underneath near detail.
        // A failed near load must not blacklist an otherwise working facade.
        if (!resident.has(c.id) && distance < 300 && !proxies.has(c.id))
          await load(c, false);
        proxies
          .get(c.id)
          ?.meshes.forEach((m) => m.setEnabled(!resident.has(c.id)));
      }
    } finally {
      busy = false;
    }
  };
  let active: Promise<void> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let latestFocus: { x: number; z: number } | undefined;
  // Recovery is session-owned, not simulation-owned: menu/studio pause must
  // not strand a failed district. Only already-required current chunks retry.
  const scheduleRecovery = () => {
    if (retryTimer !== undefined) clearTimeout(retryTimer);
    retryTimer = undefined;
    if (cancelled() || !latestFocus) return;
    const pending = chunks.flatMap((c) => {
      const distance = chunkDistance(latestFocus!, c.bounds);
      const keys = [
        ...(!resident.has(c.id) && chunkWanted(distance, false)
          ? [`${c.id}:detail`]
          : []),
        ...(!resident.has(c.id) && !proxies.has(c.id) && distance < 300
          ? [`${c.id}:lod`]
          : []),
      ];
      return keys
        .map((k) => failures.get(k))
        .filter((f) => f && f.attempts < 4);
    });
    if (!pending.length) return;
    const delay = Math.max(
      1,
      Math.min(...pending.map((f) => f!.retryAt)) - performance.now(),
    );
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      if (!cancelled() && latestFocus) void request(latestFocus);
    }, delay);
  };
  const request = (p: { x: number; z: number }): Promise<void> => {
    latestFocus = streamingFocus(p);
    if (active) return active;
    active = update(streamingFocus(p)).finally(() => {
      active = undefined;
      scheduleRecovery();
    });
    return active;
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (retryTimer !== undefined) clearTimeout(retryTimer);
    retryTimer = undefined;
    cancel();
    signal.removeEventListener('abort', cancel);
    signal.removeEventListener('abort', dispose);
    scene.onDisposeObservable.remove(disposeObserver);
    for (const c of resident.values()) {
      remove(c);
      c.dispose();
    }
    resident.clear();
    for (const lod of proxies.values()) lod.dispose();
    proxies.clear();
    failures.clear();
  };
  const disposeObserver = scene.onDisposeObservable.addOnce(dispose);
  signal.removeEventListener('abort', cancel);
  signal.addEventListener('abort', dispose, { once: true });
  if (signal.aborted || scene.isDisposed) dispose();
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
      failed: [
        ...new Set(
          [...failures.keys()].map((k) => k.slice(0, k.lastIndexOf(':'))),
        ),
      ],
      failures: Object.fromEntries(failures),
      residentPackagedBytes: chunks
        .filter((c) => resident.has(c.id))
        .reduce((s, c) => s + c.bytes, 0),
    }),
    dispose,
  };
}
