/* global console */
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { NodeIO } from '../../.cache/art/node_modules/@gltf-transform/core/dist/index.js';
import {
  ALL_EXTENSIONS,
  EXTTextureWebP,
} from '../../.cache/art/node_modules/@gltf-transform/extensions/dist/index.js';
import sharp from '../../.cache/art/node_modules/sharp/dist/index.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  report = [];
for (const file of [
  'public/assets/world/hero.glb',
  ...['02', '04', '08', '07', '01'].map(
    (id) => `public/assets/city/pedestrian-adult-${id}.glb`,
  ),
]) {
  const d = await io.read(file);
  let changed = false;
  for (const [index, t] of d.getRoot().listTextures().entries())
    if (t.getMimeType() === 'image/png') {
      const before = t.getImage(),
        after = await sharp(before)
          .webp({ lossless: true, exact: true, effort: 6 })
          .toBuffer();
      if (after.length >= before.length) continue;
      const decode = async (b) => sharp(b).ensureAlpha().raw().toBuffer();
      const a = await decode(before),
        b = await decode(after);
      assert(
        a.equals(b),
        'Lossless texture RGBA equality, including hair alpha',
      );
      report.push({
        file,
        texture: index,
        beforeBytes: before.length,
        afterBytes: after.length,
        decodedRGBASHA256: crypto.createHash('sha256').update(a).digest('hex'),
        pixelEquality: true,
      });
      t.setImage(after).setMimeType('image/webp');
      changed = true;
    }
  if (changed) {
    d.createExtension(EXTTextureWebP).setRequired(true);
    await io.write(file, d);
  }
}
await fs.writeFile(
  '.cache/art/lossless-textures.json',
  JSON.stringify(report, null, 2) + '\n',
);
console.log(
  'Pixel-identical character PNG→WebP savings',
  report.reduce((s, r) => s + r.beforeBytes - r.afterBytes, 0),
);
