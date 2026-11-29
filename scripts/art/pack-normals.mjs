import { ALL_EXTENSIONS } from '../../.cache/art/node_modules/@gltf-transform/extensions/dist/index.js';
import { NodeIO } from '../../.cache/art/node_modules/@gltf-transform/core/dist/index.js';
import sharp from '../../.cache/art/node_modules/sharp/dist/index.mjs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const id of ['04', '08', '07', '01']) {
  const path = `public/assets/city/pedestrian-adult-${id}.glb`,
    d = await io.read(path);
  // glTF texture names can be empty. Select by material slot, never by filename.
  const normals = new Set(
    d
      .getRoot()
      .listMaterials()
      .map((m) => m.getNormalTexture())
      .filter(Boolean),
  );
  for (const t of normals) {
    if (t.getMimeType() === 'image/png')
      t.setImage(
        await sharp(t.getImage())
          .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
          .toBuffer(),
      ).setMimeType('image/jpeg');
  }
  await io.write(path, d);
}
