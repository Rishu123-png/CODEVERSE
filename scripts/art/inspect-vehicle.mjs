/* global console, process */
// Offline evidence from delivered files, not catalogue promises. No downloads,
// runtime imports, captures or automatic legal/visual approval.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function documentFrom(bytes) {
  if (bytes.subarray(0, 4).toString() !== 'glTF') {
    const json = JSON.parse(bytes.toString('utf8'));
    if (json.asset?.version !== '2.0') throw Error('Expected glTF 2.0');
    return { json, binary: null, format: 'gltf' };
  }
  if (
    bytes.length < 20 ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length
  )
    throw Error('Invalid GLB v2 header or declared length');
  let offset = 12,
    json,
    binary = null;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw Error('Truncated GLB chunk header');
    const length = bytes.readUInt32LE(offset),
      kind = bytes.readUInt32LE(offset + 4);
    if (length % 4 || offset + 8 + length > bytes.length)
      throw Error('Invalid GLB chunk length');
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (kind === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    if (kind === 0x004e4942) binary = data;
    offset += length + 8;
  }
  if (!json || json.asset?.version !== '2.0')
    throw Error('Missing glTF 2.0 document');
  return { json, binary, format: 'glb' };
}
function dimensions(bytes) {
  if (!bytes) return null;
  if (bytes.length >= 24 && bytes.subarray(1, 4).toString() === 'PNG')
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  if (
    bytes.length >= 30 &&
    bytes.subarray(8, 12).toString() === 'WEBP' &&
    bytes.subarray(12, 16).toString() === 'VP8X'
  )
    return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let p = 2; p + 4 < bytes.length;) {
      if (bytes[p] !== 0xff) break;
      const marker = bytes[p + 1],
        size = bytes.readUInt16BE(p + 2);
      if (size < 2 || p + 2 + size > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 7)
        return [bytes.readUInt16BE(p + 7), bytes.readUInt16BE(p + 5)];
      p += 2 + size;
    }
  }
  return null; // Unknown encoding is reported as unknown, never guessed.
}
export function inspectVehicle(bytes) {
  const { json: j, binary, format } = documentFrom(bytes);
  const nodes = j.nodes ?? [],
    meshes = j.meshes ?? [],
    accessors = j.accessors ?? [];
  const triangles = (mesh) =>
    (mesh.primitives ?? []).reduce((sum, p) => {
      const count = accessors[p.indices ?? p.attributes?.POSITION]?.count ?? 0;
      const mode = p.mode ?? 4;
      return (
        sum +
        (mode === 4
          ? Math.floor(count / 3)
          : mode === 5 || mode === 6
            ? Math.max(0, count - 2)
            : 0)
      );
    }, 0);
  const scene = j.scenes?.[j.scene ?? 0];
  const renderable = new Set();
  function visit(i, ancestry = new Set()) {
    if (ancestry.has(i)) throw Error('Cyclic node hierarchy');
    if (!nodes[i]) throw Error(`Missing node ${i}`);
    renderable.add(i);
    for (const child of nodes[i].children ?? [])
      visit(child, new Set([...ancestry, i]));
  }
  for (const root of scene?.nodes ?? []) visit(root);
  function meshDescendants(i, ancestry = new Set()) {
    if (ancestry.has(i)) throw Error('Cyclic node hierarchy');
    const n = nodes[i];
    if (!n) throw Error(`Missing node ${i}`);
    return [
      ...(n.mesh === undefined ? [] : [n.mesh]),
      ...(n.children ?? []).flatMap((child) =>
        meshDescendants(child, new Set([...ancestry, i])),
      ),
    ];
  }
  const nodeFacts = (n, index) => ({
    index,
    name: n.name ?? '',
    inDefaultScene: renderable.has(index),
    translation: n.translation ?? [0, 0, 0],
    rotation: n.rotation ?? [0, 0, 0, 1],
    scale: n.scale ?? [1, 1, 1],
    matrix: n.matrix ?? null,
    meshes: meshDescendants(index),
    meshLocalBounds: meshDescendants(index).flatMap((i) =>
      (meshes[i]?.primitives ?? []).map((p) => {
        const a = accessors[p.attributes?.POSITION];
        return { min: a?.min ?? null, max: a?.max ?? null };
      }),
    ),
  });
  const candidates = (pattern) =>
    nodes.flatMap((n, i) =>
      pattern.test(n.name ?? '') ? [nodeFacts(n, i)] : [],
    );
  const wheelNodes = candidates(
    /^(?:Wheel_(?:FL|FR|RL|RR|(?:Front|Rear|Middle|Drive|Tag|[1-9])_(?:Left|Right|L|R))|Wheel(?:Front|Rear)[LR])$/i,
  );
  const steeringNodes = candidates(
    /Steering[_ ]?Wheel|InteriorSteeringCylinder/i,
  );
  const images = (j.images ?? []).map((image) => {
    const view =
      image.bufferView === undefined ? null : j.bufferViews?.[image.bufferView];
    const data =
      binary && view && !j.buffers?.[view.buffer ?? 0]?.uri
        ? binary.subarray(
            view.byteOffset ?? 0,
            (view.byteOffset ?? 0) + view.byteLength,
          )
        : null;
    return {
      name: image.name ?? '',
      mimeType: image.mimeType ?? null,
      uri: image.uri ?? null,
      embeddedBytes: data?.length ?? null,
      dimensions: dimensions(data),
    };
  });
  return {
    format,
    documentBytes: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    asset: j.asset,
    sceneSelection: {
      declaredDefaultScene: j.scene ?? null,
      inspectedScene: scene ? (j.scene ?? 0) : null,
      fallbackToFirstScene: j.scene === undefined && !!scene,
    },
    nodeHierarchy: nodes.map((n, index) => ({
      index,
      name: n.name ?? '',
      children: n.children ?? [],
      mesh: n.mesh ?? null,
      skin: n.skin ?? null,
      translation: n.translation ?? [0, 0, 0],
      rotation: n.rotation ?? [0, 0, 0, 1],
      scale: n.scale ?? [1, 1, 1],
      matrix: n.matrix ?? null,
      inInspectedScene: renderable.has(index),
    })),
    skins: (j.skins ?? []).map((skin) => ({
      name: skin.name ?? '',
      joints: skin.joints ?? [],
      jointNames: (skin.joints ?? []).map((i) => nodes[i]?.name ?? ''),
      skeleton: skin.skeleton ?? null,
    })),
    animations: (j.animations ?? []).map((a) => ({
      name: a.name ?? '',
      channelCount: a.channels?.length ?? 0,
      targets: (a.channels ?? []).map((c) => c.target),
      samplerInputRanges: (a.samplers ?? []).map((s) => ({
        interpolation: s.interpolation ?? 'LINEAR',
        min: accessors[s.input]?.min ?? null,
        max: accessors[s.input]?.max ?? null,
      })),
    })),
    uniqueMeshTriangles: meshes.reduce((s, m) => s + triangles(m), 0),
    defaultSceneTriangles: [...renderable].reduce(
      (s, i) =>
        s +
        (nodes[i].mesh === undefined ? 0 : triangles(meshes[nodes[i].mesh])),
      0,
    ),
    meshCount: meshes.length,
    primitiveCount: meshes.reduce((s, m) => s + (m.primitives?.length ?? 0), 0),
    wheelNodes,
    steeringNodes,
    interiorNameHints: candidates(
      /seat|dashboard|door.?card|console|pedal|headliner/i,
    ).map((n) => n.name),
    doorNameHints: candidates(/door/i).map((n) => n.name),
    animationNames: (j.animations ?? []).map((a) => a.name ?? ''),
    lodEvidence: {
      extension: (j.extensionsUsed ?? []).includes('MSFT_lod'),
      namedNodes: nodes
        .filter((n) => /(?:^|[_ -])LOD\d/i.test(n.name ?? ''))
        .map((n) => n.name),
    },
    extensionsRequired: j.extensionsRequired ?? [],
    extensionsUsed: j.extensionsUsed ?? [],
    materials: (j.materials ?? []).map((m) => ({
      name: m.name ?? '',
      alphaMode: m.alphaMode ?? 'OPAQUE',
      doubleSided: !!m.doubleSided,
      alphaCutoff: m.alphaCutoff ?? 0.5,
      emissiveFactor: m.emissiveFactor ?? [0, 0, 0],
      emissiveTexture: m.emissiveTexture ?? null,
      occlusionTexture: m.occlusionTexture ?? null,
      pbr: m.pbrMetallicRoughness ?? null,
      normalTexture: m.normalTexture ?? null,
      extensions: Object.keys(m.extensions ?? {}),
    })),
    images,
    textures: j.textures ?? [],
    samplers: j.samplers ?? [],
    externalResources: [...(j.buffers ?? []), ...(j.images ?? [])].flatMap(
      (r) => (r.uri ? [r.uri] : []),
    ),
    observations: {
      namedWheelsWithGeometry: wheelNodes.filter(
        (n) => n.inDefaultScene && n.meshes.length > 0,
      ).length,
      namedSteeringWithGeometry: steeringNodes.some(
        (n) => n.inDefaultScene && n.meshes.length > 0,
      ),
      compressedGeometry: (j.extensionsUsed ?? []).filter((x) =>
        ['KHR_draco_mesh_compression', 'EXT_meshopt_compression'].includes(x),
      ),
    },
    // Names and bounds are evidence, not proof of interior quality, correct
    // pivots, separate non-rolling brake calipers, or a working cockpit camera.
    approval: {
      legal: 'manual source/licence comparison required',
      visual: 'pending gameplay review',
      interiorGeometry:
        'manual inspection required; geometry may be merged into Body',
      wheelPivotAndAxes:
        'manual geometry/transform and runtime verification required',
      doorsArticulated: 'not inferred from names',
      lodsUsable: 'not inferred from names',
      materialsAndPerformance: 'pending WebGL2/WebGPU gameplay checks',
    },
  };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    if (!process.argv[2])
      throw Error(
        'Usage: node scripts/art/inspect-vehicle.mjs <local.glb|local.gltf>',
      );
    console.log(
      JSON.stringify(
        inspectVehicle(await fs.readFile(process.argv[2])),
        null,
        2,
      ),
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
