import { traceAssetContainer } from '../graphics/resourceTrace';
import { styleCityMaterial } from './cityArt';
import * as B from './babylon';
/** Some static servers mark .gz with Content-Encoding and the browser decodes
 * it automatically; others return the envelope untouched. Inspect bytes, not
 * the header, to avoid double decompression on Vite/preview/CDN deployments. */
export async function decodeDistrictBytes(buffer: ArrayBuffer) {
  let bytes = new Uint8Array(buffer);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const decoded = new Response(buffer).body!.pipeThrough(
      new DecompressionStream('gzip'),
    );
    bytes = new Uint8Array(await new Response(decoded).arrayBuffer());
  }
  if (
    bytes[0] !== 0x67 ||
    bytes[1] !== 0x6c ||
    bytes[2] !== 0x54 ||
    bytes[3] !== 0x46
  )
    throw new Error('District response is not a GLB');
  return bytes;
}
/** Root URL is retained so content-addressed textures resolve on the same host. */
export async function loadStreamedAsset(
  url: string,
  scene: B.Scene,
  signal: AbortSignal,
) {
  if (signal.aborted || scene.isDisposed)
    throw new DOMException('Cancelled', 'AbortError');
  const finish = async (
    pending: ReturnType<typeof B.LoadAssetContainerAsync>,
  ) => {
    const container = await pending;
    traceAssetContainer(scene, container, url);
    // Parsing/GPU uploads cannot be fetch-aborted. Own late completions even
    // after cancellation, rather than returning objects into a retired scene.
    if (signal.aborted || scene.isDisposed) {
      container.dispose();
      throw new DOMException('Cancelled', 'AbortError');
    }
    container.materials.forEach(styleCityMaterial);
    return container;
  };
  if (!url.endsWith('.gz'))
    return finish(B.LoadAssetContainerAsync(url, scene));
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`District ${response.status}: ${url}`);
  const bytes = await decodeDistrictBytes(await response.arrayBuffer());
  if (signal.aborted || scene.isDisposed)
    throw new DOMException('Cancelled', 'AbortError');
  return finish(
    B.LoadAssetContainerAsync(bytes, scene, {
      rootUrl: url.slice(0, url.lastIndexOf('/') + 1),
      pluginExtension: '.glb',
      name: url.split('/').at(-1)!.slice(0, -3),
    }),
  );
}
