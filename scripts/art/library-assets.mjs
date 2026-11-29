// Reproducible integration of individually verified, attributed source GLBs.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
export async function placeLibraryAssets({ d, io, scene, layout, load }) {
  const { copyToDocument, unpartition } = await load(
    '@gltf-transform/functions/dist/index.js',
  );
  const { ALL_EXTENSIONS } = await load(
    '@gltf-transform/extensions/dist/index.js',
  );
  io.registerExtensions(ALL_EXTENSIONS);
  const provenance = JSON.parse(
    await fs.readFile('public/assets/library/provenance.json', 'utf8'),
  );
  const placements = [
    ...layout.WORLD_PARCELS.filter((p) => p.asset).map((p) => ({
      id: p.id + ' source',
      file: p.asset,
      x: p.x,
      z: p.z,
      yaw: 0,
    })),
    ...layout.LIBRARY_PROPS,
  ];
  for (const p of placements) {
    const bytes = await fs.readFile('public/assets/library/' + p.file);
    const source = provenance.find((s) => s.file === p.file);
    if (
      !source ||
      crypto.createHash('sha256').update(bytes).digest('hex') !== source.sha256
    )
      throw Error('Library source integrity: ' + p.file);
    const doc = await io.readBinary(bytes);
    const roots = (
      doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
    ).listChildren();
    const map = copyToDocument(d, doc, roots);
    const anchor = d
      .createNode(p.id)
      .setTranslation([p.x, 0, p.z])
      .setRotation([0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2)]);
    for (const root of roots) anchor.addChild(map.get(root));
    for (const [original, copied] of map) {
      if (original.propertyType === 'Node')
        copied.setName(p.id + ' ' + original.getName());
      if (original.propertyType === 'Texture')
        copied.setName('vinish/' + p.file + '/' + original.getName());
    }
    scene.addChild(anchor);
  }
  await d.transform(unpartition());
}
