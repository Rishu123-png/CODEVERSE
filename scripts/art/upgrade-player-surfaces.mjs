/* global console */
// Repack genuine 2048px Rocketbox sources, not an upscaler or generated face.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const load = (p) =>
  import(pathToFileURL(path.resolve('.cache/art/node_modules', p)).href);
const { NodeIO } = await load('@gltf-transform/core/dist/index.js');
const { ALL_EXTENSIONS } = await load(
  '@gltf-transform/extensions/dist/index.js',
);
const { dedup, prune } = await load('@gltf-transform/functions/dist/index.js');
const sharp = (await load('sharp/dist/index.mjs')).default;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function tga(name) {
  const a = await fs.readFile('.cache/m2/' + name + '.tga'),
    w = a.readUInt16LE(12),
    h = a.readUInt16LE(14),
    ch = a[16] / 8,
    off = 18 + a[0];
  if (a[2] !== 2) throw Error('Expected uncompressed TGA');
  const data = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = off + (y * w + x) * ch,
        o = ((a[17] & 32 ? y : h - 1 - y) * w + x) * ch;
      data[o] = a[i + 2];
      data[o + 1] = a[i + 1];
      data[o + 2] = a[i];
      if (ch === 4) data[o + 3] = a[i + 3];
    }
  return { data, w, h, ch };
}
for (const [file, prefix] of [
  ['public/assets/world/hero.glb', 'm006'],
  ['public/assets/city/pedestrian-adult-07.glb', 'f007'],
]) {
  const doc = await io.read(file),
    head = doc
      .getRoot()
      .listMaterials()
      .find((m) => m.getName() === prefix + '_head');
  const { data, w, h, ch } = await tga(prefix + '_head_specular');
  const packed = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const s = (data[i * ch] + data[i * ch + 1] + data[i * ch + 2]) / 765;
    packed[i * 3] = 255;
    packed[i * 3 + 1] = Math.round((0.68 - s * 0.42) * 255);
    packed[i * 3 + 2] = 0;
  }
  const image = await sharp(packed, {
    raw: { width: w, height: h, channels: 3 },
  })
    .resize(1024)
    .png()
    .toBuffer();
  const rough = doc
    .createTexture(prefix + ' authored specular to dielectric skin roughness')
    .setImage(image)
    .setMimeType('image/png');
  head
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
    .setMetallicRoughnessTexture(rough)
    .setNormalScale(0.7);
  if (prefix === 'f007')
    for (const part of ['head', 'body', 'opacity'])
      for (const kind of part === 'opacity' ? ['color'] : ['color', 'normal']) {
        const m = doc
            .getRoot()
            .listMaterials()
            .find((m) => m.getName() === prefix + '_' + part),
          texture =
            kind === 'color' ? m.getBaseColorTexture() : m.getNormalTexture();
        const { data, w, h, ch } = await tga(prefix + '_' + part + '_' + kind);
        const bytes = await sharp(data, {
          raw: { width: w, height: h, channels: ch },
        })
          .resize(2048)
          .toFormat(kind === 'normal' || part === 'opacity' ? 'png' : 'jpeg', {
            quality: 94,
          })
          .toBuffer();
        texture
          .setImage(bytes)
          .setMimeType(
            kind === 'normal' || part === 'opacity'
              ? 'image/png'
              : 'image/jpeg',
          );
      }
  await doc.transform(dedup(), prune());
  await io.write(file, doc);
  console.log('upgraded source surfaces', file);
}
