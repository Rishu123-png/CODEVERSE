import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeDistrictBytes } from './streamedAsset';
it('accepts explicit gzip and browser Content-Encoding decompression without double decoding', async () => {
  const manifest = JSON.parse(
    readFileSync('public/assets/city/world-manifest.json', 'utf8'),
  ) as { lodUrl: string }[];
  const packed = readFileSync('public' + manifest[0].lodUrl),
    raw = gunzipSync(packed);
  expect(await decodeDistrictBytes(Uint8Array.from(packed).buffer)).toEqual(
    Uint8Array.from(raw),
  );
  expect(await decodeDistrictBytes(Uint8Array.from(raw).buffer)).toEqual(
    Uint8Array.from(raw),
  );
  await expect(
    decodeDistrictBytes(
      new TextEncoder().encode('<html>not an asset</html>').buffer,
    ),
  ).rejects.toThrow('not a GLB');
});
