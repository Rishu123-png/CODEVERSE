import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { loadStreamedAsset } from './streamedAsset';
import { createWorldStreaming } from './worldStreaming';
vi.mock('./streamedAsset', () => ({ loadStreamedAsset: vi.fn() }));
const mockLoad = vi.mocked(loadStreamedAsset);
const chunks = [0, 1000].map((x, i) => ({
  id: `district-${i}`,
  url: `${i}.glb.gz`,
  lodUrl: `${i}-lod.glb.gz`,
  bytes: 10,
  lodBytes: 2,
  bounds: { minX: x - 10, maxX: x + 10, minZ: -10, maxZ: 10 },
  proxies: [],
}));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  mockLoad.mockReset();
});
function setup() {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    abort = new AbortController();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => chunks }),
  );
  vi.stubGlobal('window', new EventTarget());
  const containers: AssetContainer[] = [];
  mockLoad.mockImplementation(async () => {
    const c = new AssetContainer(scene),
      m = new Mesh('owned district mesh', scene);
    c.meshes.push(m);
    c.removeAllFromScene();
    containers.push(c);
    return c;
  });
  return {
    scene,
    abort,
    containers,
    cleanup: () => {
      scene.dispose();
      engine.dispose();
    },
  };
}
describe('district resource ownership', () => {
  it('retires BEFORE fetching replacement detail and bounds repeated trip resources', async () => {
    const s = setup(),
      add = vi.fn(),
      remove = vi.fn();
    try {
      const stream = await createWorldStreaming(
        s.scene,
        s.abort.signal,
        add,
        remove,
      );
      await stream.prime({ x: 0, z: 0 });
      const original = mockLoad.getMockImplementation()!;
      mockLoad.mockImplementation(async (...args) => {
        expect(s.scene.meshes).toHaveLength(0);
        return original(...args);
      });
      for (let cycle = 0; cycle < 5; cycle++)
        for (const x of [1000, 0]) {
          await stream.prime({ x, z: 0 });
          expect(stream.diagnostics().resident).toEqual([
            x === 0 ? 'district-0' : 'district-1',
          ]);
          expect(s.scene.meshes).toHaveLength(1);
          expect(
            s.containers.filter((c) => c.meshes.some((m) => !m.isDisposed())),
          ).toHaveLength(1);
        }
      expect(mockLoad.mock.calls.some(([url]) => url.includes('-lod'))).toBe(
        false,
      );
      stream.dispose();
      stream.dispose();
      expect(s.scene.meshes).toHaveLength(0);
      expect(stream.diagnostics().resident).toEqual([]);
      expect(stream.diagnostics().distant).toEqual([]);
      expect(add).toHaveBeenCalledTimes(remove.mock.calls.length);
    } finally {
      s.cleanup();
    }
  });
  it('recovers a transient detail failure independently from the working facade', async () => {
    const s = setup();
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockLoad.mockImplementationOnce(async () => {
      throw Error('503');
    });
    try {
      const stream = await createWorldStreaming(
        s.scene,
        s.abort.signal,
        vi.fn(),
        vi.fn(),
      );
      await stream.prime({ x: 0, z: 0 });
      expect(stream.diagnostics().failed).toEqual(['district-0']);
      expect(stream.diagnostics().distant).toEqual(['district-0']);
      expect(mockLoad).toHaveBeenCalledTimes(2);
      await stream.prime({ x: 0, z: 0 });
      expect(mockLoad).toHaveBeenCalledTimes(2);
      clock = 1100;
      await stream.prime({ x: 0, z: 0 });
      expect(stream.diagnostics().resident).toEqual(['district-0']);
      expect(stream.diagnostics().failed).toEqual([]);
      expect(s.containers[0].meshes.every((m) => !m.isEnabled())).toBe(true);
      stream.dispose();
    } finally {
      s.cleanup();
    }
  });
  it('does not let a failed distant facade blacklist near detail', async () => {
    const s = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockLoad.mockRejectedValueOnce(Error('facade 503'));
    try {
      const stream = await createWorldStreaming(
        s.scene,
        s.abort.signal,
        vi.fn(),
        vi.fn(),
      );
      await stream.prime({ x: 250, z: 0 });
      expect(mockLoad.mock.calls[0][0]).toBe('0-lod.glb.gz');
      expect(stream.diagnostics().failed).toEqual(['district-0']);
      await stream.prime({ x: 0, z: 0 });
      expect(mockLoad.mock.calls[1][0]).toBe('0.glb.gz');
      expect(stream.diagnostics().resident).toEqual(['district-0']);
      expect(stream.diagnostics().failed).toEqual([]);
      stream.dispose();
    } finally {
      s.cleanup();
    }
  });
  it('bounds repeated failures instead of refetching every frame', async () => {
    const s = setup();
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockLoad.mockRejectedValue(Error('404'));
    try {
      const stream = await createWorldStreaming(
        s.scene,
        s.abort.signal,
        vi.fn(),
        vi.fn(),
      );
      for (let n = 0; n < 100; n++) {
        await stream.prime({ x: 0, z: 0 });
        clock += 30_000;
      }
      expect(mockLoad).toHaveBeenCalledTimes(8); // four attempts each for detail/facade
      expect(stream.diagnostics().failures['district-0:detail'].attempts).toBe(
        4,
      );
      stream.dispose();
    } finally {
      s.cleanup();
    }
  });
  it('cancels a pending fetch and destroys its late completion without registration', async () => {
    const s = setup(),
      add = vi.fn();
    let resolve!: (c: AssetContainer) => void;
    mockLoad.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    try {
      const stream = await createWorldStreaming(
        s.scene,
        s.abort.signal,
        add,
        vi.fn(),
      );
      const pending = stream.prime({ x: 0, z: 0 });
      await Promise.resolve();
      await Promise.resolve();
      stream.dispose();
      const c = new AssetContainer(s.scene),
        m = new Mesh('late', s.scene);
      c.meshes.push(m);
      resolve(c);
      await pending;
      expect(m.isDisposed()).toBe(true);
      expect(add).not.toHaveBeenCalled();
      expect(mockLoad.mock.calls[0][2].aborted).toBe(true);
    } finally {
      s.cleanup();
    }
  });
  it.each(['parent abort', 'scene disposal'])(
    'releases resident ownership on %s',
    async (reason) => {
      const s = setup(),
        remove = vi.fn();
      try {
        const stream = await createWorldStreaming(
          s.scene,
          s.abort.signal,
          vi.fn(),
          remove,
        );
        await stream.prime({ x: 0, z: 0 });
        if (reason === 'parent abort') s.abort.abort();
        else s.scene.dispose();
        expect(stream.diagnostics().resident).toEqual([]);
        expect(remove).toHaveBeenCalledOnce();
        stream.dispose();
      } finally {
        s.cleanup();
      }
    },
  );
});

it('recovers without simulation/render updates and cancels its backoff timer on disposal', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const s = setup();
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const stream = await createWorldStreaming(
      s.scene,
      s.abort.signal,
      vi.fn(),
      vi.fn(),
    );
    mockLoad.mockRejectedValueOnce(Error('temporary 503'));
    await stream.prime({ x: 0, z: 0 });
    expect(stream.diagnostics().failed).toEqual(['district-0']);
    clock = 1001;
    await vi.advanceTimersByTimeAsync(1001);
    expect(stream.diagnostics().resident).toContain('district-0');
    expect(stream.diagnostics().failed).toEqual([]);
    mockLoad.mockRejectedValue(Error('offline'));
    await stream.prime({ x: 1000, z: 0 });
    const calls = mockLoad.mock.calls.length;
    stream.dispose();
    clock += 30000;
    await vi.advanceTimersByTimeAsync(30000);
    expect(mockLoad).toHaveBeenCalledTimes(calls);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    s.cleanup();
  }
});
