import { afterEach, expect, it, vi } from 'vitest';
import type { Scene } from '@babylonjs/core/scene';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from './babylon';
import { loadStreamedAsset } from './streamedAsset';
vi.mock('./babylon', () => ({ LoadAssetContainerAsync: vi.fn() }));
afterEach(() => {
  vi.mocked(LoadAssetContainerAsync).mockReset();
  vi.unstubAllGlobals();
});
it.each([
  ['raw', 'abort'],
  ['gzip', 'abort'],
  ['raw', 'scene disposal'],
  ['gzip', 'scene disposal'],
])('disposes late %s parsing after %s', async (kind, reason) => {
  const abort = new AbortController(),
    scene = { isDisposed: false } as Scene,
    dispose = vi.fn();
  let resolve!: (c: AssetContainer) => void;
  vi.mocked(LoadAssetContainerAsync).mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  // An already HTTP-decoded response is deliberately used for .gz as well.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new TextEncoder().encode('glTF test').buffer,
    }),
  );
  const pending = loadStreamedAsset(
    kind === 'raw' ? '/test.glb' : '/assets/city/test.glb.gz',
    scene,
    abort.signal,
  );
  await vi.waitFor(() =>
    expect(LoadAssetContainerAsync).toHaveBeenCalledOnce(),
  );
  if (reason === 'abort') abort.abort();
  else Object.defineProperty(scene, 'isDisposed', { value: true });
  resolve({ dispose } as unknown as AssetContainer);
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(dispose).toHaveBeenCalledOnce();
});
it('rejects cancelled/disposed scene loads before starting work', async () => {
  const abort = new AbortController();
  abort.abort();
  await expect(
    loadStreamedAsset(
      '/test.glb',
      { isDisposed: false } as Scene,
      abort.signal,
    ),
  ).rejects.toMatchObject({ name: 'AbortError' });
  await expect(
    loadStreamedAsset(
      '/test.glb',
      { isDisposed: true } as Scene,
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(LoadAssetContainerAsync).not.toHaveBeenCalled();
});
