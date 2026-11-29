/* global console */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { NodeIO } from '../../.cache/art/node_modules/@gltf-transform/core/dist/index.js';
import { ALL_EXTENSIONS } from '../../.cache/art/node_modules/@gltf-transform/extensions/dist/index.js';
import {
  dedup,
  prune,
  quantize,
  textureCompress,
  getBounds,
} from '../../.cache/art/node_modules/@gltf-transform/functions/dist/index.js';
import sharp from '../../.cache/art/node_modules/sharp/dist/index.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const source = await fs.readFile('.cache/CarConcept.download');
const sourceGitBlob = crypto
  .createHash('sha1')
  .update(`blob ${source.length}\0`)
  .update(source)
  .digest('hex');
assert.equal(
  sourceGitBlob,
  'c0f38c989a78cc4ba63253b5338705e0afb0142f',
  'Pinned car source integrity',
);
const sourceSHA256 = crypto.createHash('sha256').update(source).digest('hex');
const doc = await io.read('.cache/CarConcept.download');
// Targeted WebGPU compatibility: the source's screen-space transmission path
// produced a blank world whenever a car entered the frustum in this renderer.
// Keep dielectric, transparent, reflective glazing; do not create its extra scene RTT.
for (const m of doc.getRoot().listMaterials()) {
  if (m.getExtension('KHR_materials_transmission')) {
    m.setExtension('KHR_materials_transmission', null);
    m.setAlphaMode('BLEND')
      .setDoubleSided(true)
      .setBaseColorFactor([0.43, 0.53, 0.56, 0.22])
      .setMetallicFactor(0)
      .setRoughnessFactor(0.1);
  }
}
for (const ext of doc.getRoot().listExtensionsUsed())
  if (ext.extensionName === 'KHR_materials_transmission') ext.dispose();
// Retain detailed interior, separate wheel/door pivots and PBR layers. Cap texture residency.
await doc.transform(
  textureCompress({ encoder: sharp, resize: [512, 512] }),
  dedup(),
  prune(),
  quantize({ quantizePosition: 14, quantizeNormal: 10 }),
);
const bytes = await io.writeBinary(doc);
await fs.writeFile('public/assets/city/concept-car.glb', bytes);
const ref = (await fs.readFile('.cache/car-ref.txt', 'utf8')).trim();
await fs.writeFile(
  'public/assets/city/car-provenance.json',
  JSON.stringify(
    {
      sourceGitBlob,
      sourceSHA256,
      source: `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/${ref}/Models/CarConcept`,
      copyright: '2024 Darmstadt Graphics Group GmbH',
      author: 'Eric Chadwick (model and textures); original by Unity Fan',
      license:
        'CC-BY-4.0 derivative; see ../licenses/car-concept-CC-BY-4.0.txt and car-concept-source.md',
      modifications:
        'Textures capped at 512px, geometry quantized. Screen-space transmission replaced with transparent dielectric PBR glazing for WebGPU compatibility. No endorsement implied.',
      bytes: bytes.length,
      bounds: getBounds(doc.getRoot().listScenes()[0]),
    },
    null,
    2,
  ),
);
console.log(bytes.length, getBounds(doc.getRoot().listScenes()[0]));
