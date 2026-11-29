/* global Buffer, console, process */
// Content-addressed texture storage: remove duplicate embedded image bytes from
// district GLBs without changing geometry, decoded pixels, UVs or close quality.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { gzipSync, gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
export async function externalizeCity() {
  const dir = 'public/assets/city';
  await fs.mkdir(dir + '/textures', { recursive: true });
  const manifest = JSON.parse(
    await fs.readFile(dir + '/world-manifest.json', 'utf8'),
  );
  const validator = await import(
    pathToFileURL(
      path.resolve('.cache/art/node_modules/gltf-validator/index.js'),
    ).href
  );
  for (const c of manifest)
    for (const field of ['url', 'lodUrl']) {
      if (c[field].endsWith('.gz')) continue;
      const file = 'public' + c[field],
        bytes = await fs.readFile(file);
      const j = JSON.parse(
        bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
      );
      const binAt = 20 + bytes.readUInt32LE(12) + 8,
        bin = bytes.subarray(binAt);
      const removed = new Set(),
        ranges = [];
      for (const image of j.images ?? []) {
        if (image.bufferView === undefined) continue;
        const index = image.bufferView,
          view = j.bufferViews[index];
        assert.equal(view.buffer, 0);
        const data = bin.subarray(
          view.byteOffset ?? 0,
          (view.byteOffset ?? 0) + view.byteLength,
        );
        const hash = crypto.createHash('sha256').update(data).digest('hex');
        const ext =
          image.mimeType === 'image/jpeg'
            ? 'jpg'
            : image.mimeType === 'image/webp'
              ? 'webp'
              : 'png';
        image.uri = `textures/${hash}.${ext}`;
        await fs.writeFile(dir + '/' + image.uri, data);
        delete image.bufferView;
        if (!removed.has(index)) {
          ranges.push([
            view.byteOffset ?? 0,
            (view.byteOffset ?? 0) + view.byteLength,
          ]);
          removed.add(index);
        }
      }
      if (ranges.length) {
        // Keep inter-image alignment padding; all retained offsets stay 4-byte aligned.
        ranges.sort((a, b) => a[0] - b[0]);
        const aligned = ranges.map(([start, end]) => [
          start,
          start + Math.floor((end - start) / 4) * 4,
        ]);
        const shift = (offset) =>
          offset -
          aligned.reduce((n, [a, b]) => n + (offset >= b ? b - a : 0), 0);
        const parts = [];
        let at = 0;
        for (const [a, b] of aligned) {
          parts.push(bin.subarray(at, a));
          at = b;
        }
        parts.push(bin.subarray(at, j.buffers[0].byteLength));
        const out = Buffer.concat(parts),
          remap = new Map();
        j.bufferViews.forEach((v, i) => {
          if (removed.has(i)) return;
          remap.set(i, remap.size);
          if (v.buffer === 0) v.byteOffset = shift(v.byteOffset ?? 0);
          const m = v.extensions?.EXT_meshopt_compression;
          if (m?.buffer === 0) m.byteOffset = shift(m.byteOffset ?? 0);
        });
        j.bufferViews = j.bufferViews.filter((_, i) => !removed.has(i));
        function visit(obj) {
          if (!obj || typeof obj !== 'object') return;
          for (const [k, v] of Object.entries(obj)) {
            if (k === 'bufferView') {
              assert(remap.has(v));
              obj[k] = remap.get(v);
            } else visit(v);
          }
        }
        visit(j);
        j.buffers[0].byteLength = out.length;
        let json = Buffer.from(JSON.stringify(j));
        json = Buffer.concat([
          json,
          Buffer.alloc((4 - (json.length % 4)) % 4, 32),
        ]);
        const binary = Buffer.concat([
            out,
            Buffer.alloc((4 - (out.length % 4)) % 4),
          ]),
          header = Buffer.alloc(20),
          bh = Buffer.alloc(8);
        header.write('glTF');
        header.writeUInt32LE(2, 4);
        header.writeUInt32LE(28 + json.length + binary.length, 8);
        header.writeUInt32LE(json.length, 12);
        header.writeUInt32LE(0x4e4f534a, 16);
        bh.writeUInt32LE(binary.length);
        bh.writeUInt32LE(0x004e4942, 4);
        const result = Buffer.concat([header, json, bh, binary]);
        const report = await validator.validateBytes(result, {
          externalResourceFunction: async (uri) =>
            new Uint8Array(await fs.readFile(dir + '/' + uri)),
          writeTimestamp: false,
        });
        assert.equal(
          report.issues.numErrors,
          0,
          file + ' ' + JSON.stringify(report.issues.messages.slice(0, 3)),
        );
        await fs.writeFile(file, result);
      }
      const original = await fs.readFile(file),
        packed = gzipSync(original, { level: 9 });
      assert.deepEqual(gunzipSync(packed), original);
      await fs.writeFile(file + '.gz', packed);
      await fs.unlink(file);
      c[field] += '.gz';
      c[field === 'url' ? 'bytes' : 'lodBytes'] = packed.length;
    }
  await fs.writeFile(
    dir + '/world-manifest.json',
    JSON.stringify(manifest, null, 2) + '\n',
  );
  console.log(
    'Externalized identical city images; chunk bytes',
    manifest.reduce((n, c) => n + c.bytes + c.lodBytes, 0),
  );
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  await externalizeCity();
