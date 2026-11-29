import { prune } from '../../.cache/art/node_modules/@gltf-transform/functions/dist/index.js';
/* global console, process */
import { ALL_EXTENSIONS } from '../../.cache/art/node_modules/@gltf-transform/extensions/dist/index.js';
import { NodeIO } from '../../.cache/art/node_modules/@gltf-transform/core/dist/index.js';
import {
  Vector3,
  Quaternion,
  Matrix,
} from '../../node_modules/@babylonjs/core/Maths/math.vector.js';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  path = process.env.ROCKETBOX_DESTINATION || 'public/assets/world/hero.glb',
  d = await io.read(path),
  r = d.getRoot();
const modes = process.env.SEAT_ONLY
  ? ['SitBench']
  : ['Sit', 'SitUrban', 'SitBench'];
for (const a of r.listAnimations())
  if (modes.includes(a.getName())) a.dispose();
const nodes = r.listNodes().filter((n) => n.getName().startsWith('Bip01'));
const original = nodes.map((n) => ({
  n,
  t: [...n.getTranslation()],
  q: [...n.getRotation()],
}));
const node = (name) => nodes.find((n) => n.getName() === name);
const pos = (n) =>
  Vector3.TransformCoordinates(
    Vector3.Zero(),
    Matrix.FromArray(n.getWorldMatrix()),
  );
const rotation = (n) => {
  const q = new Quaternion();
  Matrix.FromArray(n.getWorldMatrix()).decompose(undefined, q);
  return q;
};
const align = (n, child, target) => {
  const a = pos(child).subtract(pos(n)).normalize(),
    b = target.subtract(pos(n)).normalize(),
    cross = Vector3.Cross(a, b);
  let q = new Quaternion(cross.x, cross.y, cross.z, 1 + Vector3.Dot(a, b))
    .normalize()
    .multiply(rotation(n));
  const parent = n.getParentNode();
  if (parent) q = rotation(parent).conjugate().multiply(q);
  n.setRotation(q.asArray());
};
// Offline analytic two-bone placement preserves real limb lengths; this exports
// constrained poses. Steering samples are authored IK, not motion capture.
const limb = (a, b, c, target, bend) => {
  const p = pos(a),
    L1 = Vector3.Distance(p, pos(b)),
    L2 = Vector3.Distance(pos(b), pos(c)),
    delta = target.subtract(p),
    D = Math.min(
      L1 + L2 - 0.0001,
      Math.max(Math.abs(L1 - L2) + 0.0001, delta.length()),
    ),
    dir = delta.normalize();
  const along = (L1 * L1 - L2 * L2 + D * D) / (2 * D),
    out = Math.sqrt(Math.max(0, L1 * L1 - along * along));
  const normal = bend.subtract(dir.scale(Vector3.Dot(bend, dir))).normalize();
  const knee = p.add(dir.scale(along)).add(normal.scale(out));
  align(a, b, knee);
  align(b, c, p.add(dir.scale(D)));
};
const buffer = r.listBuffers()[0];
for (const mode of modes) {
  const bench = mode === 'SitBench',
    urban = mode === 'SitUrban';
  const frames = new Map(
    nodes.map((n) => [n, { rotation: [], translation: [] }]),
  );
  const samples = bench ? 2 : 9;
  for (let frame = 0; frame < samples; frame++) {
    const steering = bench ? 0 : ((frame / (samples - 1)) * 2 - 1) * 0.9;
    for (const { n, t, q } of original) n.setTranslation(t).setRotation(q);
    const hip = node('Bip01'),
      t = hip.getTranslation();
    hip.setTranslation([
      t[0],
      bench ? 0.53 : urban ? 0.32 : 0.25,
      bench ? 0 : 0.15,
    ]);
    const spine = node('Bip01 Spine'),
      spine1 = node('Bip01 Spine1');
    align(
      spine,
      spine1,
      pos(spine).add(new Vector3(0, 0.13, bench || urban ? 0.008 : 0.058)),
    );
    for (const side of ['L', 'R']) {
      const sign = side === 'L' ? 1 : -1;
      limb(
        node(`Bip01 ${side} Thigh`),
        node(`Bip01 ${side} Calf`),
        node(`Bip01 ${side} Foot`),
        new Vector3(sign * 0.15, urban ? 0.13 : 0.07, bench ? 0.42 : 0.9),
        new Vector3(0, 0, 1),
      );
      const foot = node(`Bip01 ${side} Foot`),
        toe = node(`Bip01 ${side} Toe0`);
      if (toe) align(foot, toe, pos(foot).add(new Vector3(0, 0, 0.12)));
      limb(
        node(`Bip01 ${side} UpperArm`),
        node(`Bip01 ${side} Forearm`),
        node(`Bip01 ${side} Hand`),
        new Vector3(
          sign * (bench ? 0.18 : 0.15 * Math.cos(steering)),
          (bench ? 0.68 : urban ? 0.7 : 0.65) +
            (bench ? 0 : sign * 0.15 * Math.sin(steering)),
          bench ? 0.28 : urban ? 0.56 : 0.94,
        ),
        new Vector3(sign * 0.7, -0.5, -0.25),
      );
    }
    for (const n of nodes) {
      frames.get(n).rotation.push(...n.getRotation());
      frames.get(n).translation.push(...n.getTranslation());
    }
  }
  const time = d
      .createAccessor('seat seconds')
      .setType('SCALAR')
      .setArray(
        new Float32Array(
          Array.from({ length: samples }, (_, i) => i / (samples - 1)),
        ),
      )
      .setBuffer(buffer),
    anim = d.createAnimation(mode);
  for (const n of nodes)
    for (const [path, vals, type] of [
      ['rotation', frames.get(n).rotation, 'VEC4'],
      ['translation', frames.get(n).translation, 'VEC3'],
    ]) {
      const out = d
          .createAccessor('seated ' + n.getName())
          .setType(type)
          .setArray(new Float32Array(vals))
          .setBuffer(buffer),
        sampler = d
          .createAnimationSampler()
          .setInput(time)
          .setOutput(out)
          .setInterpolation('LINEAR');
      anim.addSampler(sampler);
      anim.addChannel(
        d
          .createAnimationChannel()
          .setTargetNode(n)
          .setTargetPath(path)
          .setSampler(sampler),
      );
    }
}
for (const { n, t, q } of original) n.setTranslation(t).setRotation(q);
await d.transform(
  prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }),
);
await io.write(path, d);
console.log(
  `Authored ${modes.join(', ')} on the actual skeleton with limb-length constraints`,
);
