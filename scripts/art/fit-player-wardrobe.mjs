/* global console */
// Bounded, offline fit to the two existing default bodies. No runtime SDK.
// Original raw inputs live in .cache/m2; individually credited in characters/ATTRIBUTION.md.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const load = (p) =>
  import(pathToFileURL(path.resolve('.cache/art/node_modules', p)).href);
const { Document, NodeIO } = await load('@gltf-transform/core/dist/index.js');
const { copyToDocument, mergeDocuments, dedup, prune, weld, unpartition } =
  await load('@gltf-transform/functions/dist/index.js');
const { ALL_EXTENSIONS } = await load(
  '@gltf-transform/extensions/dist/index.js',
);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  output = new Document();
const cargo = await io.read('.cache/m2/cargo-pants.glb'),
  boots = await io.read('.cache/m2/chelsea-boot.glb');
const point = (p, m) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];
for (const [id, file, waist, ankle] of [
  ['male-default', 'public/assets/world/hero.glb', 0.99, 0.09],
  ['female-default', 'public/assets/city/pedestrian-adult-07.glb', 0.94, 0.1],
]) {
  const doc = await io.read(file),
    root = doc.getRoot(),
    scene = root.listScenes()[0],
    bodyNode = root.listNodes().find((n) => n.getMesh());
  const skin = bodyNode.getSkin(),
    body = bodyNode.getMesh().listPrimitives()[0],
    pos = body.getAttribute('POSITION'),
    joints = body.getAttribute('JOINTS_0'),
    weights = body.getAttribute('WEIGHTS_0');
  const buffer = root.listBuffers()[0];
  root.listAnimations().forEach((a) => a.dispose());
  bodyNode.setMesh(null).setSkin(null);
  root.listMeshes().forEach((m) => m.dispose());
  // Reference surface in Rocketbox binding coordinates (Z up). Retain exact joint order.
  function closest(p) {
    let best = Infinity,
      at = 0;
    const v = [];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      if (p[0] * v[0] < -0.002) continue;
      const d = (p[0] - v[0]) ** 2 + (p[1] - v[1]) ** 2 + (p[2] - v[2]) ** 2;
      if (d < best) {
        best = d;
        at = i;
      }
    }
    return at;
  }
  const attr = (type, data) =>
    doc.createAccessor().setType(type).setArray(data).setBuffer(buffer);
  function wearable(name, positions, normals, uv, indices, material) {
    const js = new Uint16Array((positions.length / 3) * 4),
      ws = new Float32Array(js.length);
    for (let i = 0; i < positions.length / 3; i++) {
      const at = closest(positions.slice(i * 3, i * 3 + 3));
      js.set(joints.getElement(at, []), i * 4);
      ws.set(weights.getElement(at, []), i * 4);
    }
    const pr = doc
      .createPrimitive()
      .setAttribute('POSITION', attr('VEC3', new Float32Array(positions)))
      .setAttribute('NORMAL', attr('VEC3', new Float32Array(normals)))
      .setAttribute('JOINTS_0', attr('VEC4', js))
      .setAttribute('WEIGHTS_0', attr('VEC4', ws))
      .setIndices(attr('SCALAR', new Uint32Array(indices)))
      .setMaterial(material);
    if (uv) pr.setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(uv)));
    const mesh = doc.createMesh(id + ':' + name).addPrimitive(pr),
      node = doc
        .createNode(id + ':' + name)
        .setMesh(mesh)
        .setSkin(skin);
    scene.addChild(node);
  }
  // Cut the destination jacket surface with actual triangle/plane clipping.
  // Centroid-only deletion leaves a visibly saw-toothed hem on the female fit.
  const positions = [],
    normals = [],
    uv = [],
    indices = [];
  const normal = body.getAttribute('NORMAL'),
    tex = body.getAttribute('TEXCOORD_0');
  const width = id === 'male-default' ? 0.215 : 0.195;
  const clip = (polygon, distance) => {
    const out = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length],
        da = distance(a.p),
        db = distance(b.p);
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db),
          mix = (x, y) => x.map((v, j) => v + (y[j] - v) * t);
        out.push({ p: mix(a.p, b.p), n: mix(a.n, b.n), uv: mix(a.uv, b.uv) });
      }
    }
    return out;
  };
  const sourceIndex = body.getIndices().getArray();
  for (let i = 0; i < sourceIndex.length; i += 3) {
    let polygon = [sourceIndex[i], sourceIndex[i + 1], sourceIndex[i + 2]].map(
      (j) => ({
        p: pos.getElement(j, []),
        n: normal.getElement(j, []),
        uv: tex.getElement(j, []),
      }),
    );
    for (const plane of [
      (p) => p[2] - waist - 0.02,
      (p) => waist + 0.49 - p[2],
      (p) => width - p[0],
      (p) => width + p[0],
    ])
      polygon = clip(polygon, plane);
    if (polygon.length < 3) continue;
    const offset = positions.length / 3;
    for (const v of polygon) {
      const length = Math.hypot(...v.n) || 1,
        n = v.n.map((x) => x / length);
      positions.push(...v.p.map((p, j) => p + n[j] * 0.012));
      normals.push(...n);
      uv.push(...v.uv);
    }
    for (let j = 1; j < polygon.length - 1; j++)
      indices.push(offset, offset + j, offset + j + 1);
  }
  const vest = doc
    .createMaterial('utility gilet | ripstop navy')
    .setBaseColorFactor([0.075, 0.13, 0.16, 1])
    .setRoughnessFactor(0.82)
    .setDoubleSided(true);
  wearable('vest', positions, normals, uv, indices, vest);
  for (const [source, kind] of [
    [cargo, 'cargo'],
    [boots, 'boots'],
  ]) {
    const sourceMats = source.getRoot().listMaterials();
    const map = copyToDocument(doc, source, sourceMats);
    const batches = new Map();
    if (kind === 'boots')
      for (const material of sourceMats) {
        const fitted = map.get(material);
        if (/Calf_Tan|Lining_Tan/.test(material.getName()))
          fitted.setBaseColorFactor([0.26, 0.21, 0.18, 1]);
      }
    for (const node of source
      .getRoot()
      .listNodes()
      .filter((n) => n.getMesh())) {
      const m = node.getWorldMatrix();
      for (const pr of node.getMesh().listPrimitives()) {
        const p = pr.getAttribute('POSITION'),
          n = pr.getAttribute('NORMAL'),
          tex = pr.getAttribute('TEXCOORD_0'),
          pp = [],
          nn = [],
          tt = [];
        for (let i = 0; i < p.getCount(); i++) {
          let v = point(p.getElement(i, []), m),
            normal = n.getElement(i, []);
          if (kind === 'cargo') {
            // Tailor waistband/leg length; x spread matches the target's original legs.
            v = [
              v[0] * (id === 'female-default' ? 1.02 : 1.13),
              -v[2] * 0.95,
              ankle + (v[1] * (waist - ankle)) / 0.9493,
            ];
            normal = [normal[0], -normal[2], normal[1]];
          } else {
            // Source is a real left/right pair. Map foot centres to the existing bind stance.
            const side = node.getName().startsWith('Left') ? 1 : -1;
            v = [
              (v[0] - side * 0.06) * 1.18 + side * 0.118,
              -v[2] * 0.92 + (id === 'female-default' ? 0.035 : -0.025),
              v[1] * 0.88,
            ];
            normal = [normal[0], -normal[2], normal[1]];
          }
          pp.push(...v);
          nn.push(...normal);
          if (tex) tt.push(...tex.getElement(i, []));
        }
        const material = map.get(pr.getMaterial());
        const batch = batches.get(material) ?? {
          p: [],
          n: [],
          uv: [],
          indices: [],
          hasUV: !!tex,
        };
        const offset = batch.p.length / 3;
        batch.p.push(...pp);
        batch.n.push(...nn);
        batch.uv.push(...tt);
        for (const index of pr.getIndices().getArray())
          batch.indices.push(index + offset);
        batches.set(material, batch);
      }
    }
    for (const [material, batch] of batches)
      wearable(
        kind + '-' + material.getName(),
        batch.p,
        batch.n,
        batch.hasUV ? batch.uv : null,
        batch.indices,
        material,
      );
  }
  // Baked under-garment masks share the source's full vertex streams. No per-switch
  // index generation or mutations to the shared NPC source geometry at runtime.
  for (const [name, pants, shoes] of [
    ['base-cargo', true, false],
    ['base-boots', false, true],
    ['base-cargo-boots', true, true],
  ]) {
    const ix = body.getIndices().getArray(),
      filtered = [];
    for (let i = 0; i < ix.length; i += 3) {
      const h =
        (pos.getElement(ix[i], [])[2] +
          pos.getElement(ix[i + 1], [])[2] +
          pos.getElement(ix[i + 2], [])[2]) /
        3;
      if (
        (pants && h < waist - 0.025 && h > ankle + 0.02) ||
        (shoes && h < ankle + 0.02)
      )
        continue;
      filtered.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    const pr = body
      .clone()
      .setMaterial(null)
      .setIndices(attr('SCALAR', new Uint32Array(filtered)));
    scene.addChild(
      doc
        .createNode(id + ':' + name)
        .setSkin(skin)
        .setMesh(doc.createMesh(id + ':' + name).addPrimitive(pr)),
    );
  }
  await doc.transform(weld(), prune());
  mergeDocuments(output, doc);
  console.log('fitted', id, 'joints', skin.listJoints().length);
}
const scenes = output.getRoot().listScenes();
for (const scene of scenes.slice(1)) {
  for (const node of scene.listChildren()) scenes[0].addChild(node);
  scene.dispose();
}
output.getRoot().setDefaultScene(scenes[0]);
await output.transform(dedup(), prune(), unpartition());
await fs.mkdir('public/assets/characters', { recursive: true });
output.getRoot().getAsset().copyright =
  'Fitted Cargo Pants and Chelsea Boot by vinish.dev, CC BY 4.0; body masks and gilet derived from Microsoft Rocketbox, MIT; CodeVerse fitting and weight transfer. See ATTRIBUTION.md.';
await io.write('public/assets/characters/fitted-wardrobe.glb', output);
console.log(
  'Wrote fitted wardrobe; rendered/animation acceptance still required.',
);
