/* global console, process */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import validator from '../../.cache/art/node_modules/gltf-validator/index.js';
const manifest = JSON.parse(
  await fs.readFile('public/assets/city/world-manifest.json', 'utf8'),
);
const files = [
  ...[
    'city.glb',
    'hero.glb',
    'canopy.glb',
    'oak.glb',
    'blossom.glb',
    'underplanting.glb',
    'daylight.env',
    ...Array.from({ length: 6 }, (_, i) => `sky-${i}.rgba`),
  ].map((f) => 'public/assets/world/' + f),
  ...[
    'concept-car.glb',
    'touring-suv.glb',
    'metro-hatch.glb',
    'pedestrian-adult-02.glb',
    'pedestrian-adult-04.glb',
    'pedestrian-adult-08.glb',
    'pedestrian-adult-07.glb',
    'pedestrian-adult-01.glb',
    'world-manifest.json',
  ].map((f) => 'public/assets/city/' + f),
  ...JSON.parse(
    await fs.readFile('public/assets/library/provenance.json', 'utf8'),
  ).map((s) => 'public/assets/library/' + s.file),
  ...manifest.flatMap((c) => ['public' + c.url, 'public' + c.lodUrl]),
  'public/assets/decoders/meshopt_decoder.js',
  'public/assets/characters/graduation-cap.glb',
  'public/assets/characters/fitted-wardrobe.glb',
  'public/assets/characters/smart-glasses.glb',
  'public/assets/characters/studio-stone.jpg',
  'public/assets/characters/studio-oak.jpg',
];
const assets = [];
for (const file of new Set(files)) {
  const bytes = await fs.readFile(file),
    item = {
      file,
      bytes: bytes.length,
      sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    };
  if (file.endsWith('.glb') || file.endsWith('.glb.gz')) {
    const raw = file.endsWith('.gz') ? gunzipSync(bytes) : bytes;
    const r = await validator.validateBytes(raw, {
      uri: file,
      writeTimestamp: false,
      externalResourceFunction: async (uri) =>
        new Uint8Array(
          await fs.readFile(path.resolve(path.dirname(file), uri)),
        ),
    });
    Object.assign(item, {
      errors: r.issues.numErrors,
      warnings: r.issues.numWarnings,
    });
    assert.equal(r.issues.numErrors, 0, file);
  }
  assets.push(item);
}
// Console-only by default. An explicit output is an optional local diagnostic,
// never a new repository reporting document.
const output = process.env.ASSET_VALIDATION;
if (output) {
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(
    output,
    JSON.stringify(
      { runtimeBytes: assets.reduce((s, a) => s + a.bytes, 0), assets },
      null,
      2,
    ) + '\n',
  );
}
console.log(`${assets.length} runtime files validated; zero GLB errors.`);
