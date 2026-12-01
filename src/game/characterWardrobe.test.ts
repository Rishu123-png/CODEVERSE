import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
function glb(file: string) {
  const b = readFileSync(
    new URL('../../public/assets/' + file, import.meta.url),
  );
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
}
it('ships both fitted bodies in the default scene with exact source joint ordering', () => {
  const fitted = glb('characters/fitted-wardrobe.glb');
  expect(fitted.scenes).toHaveLength(1);
  expect(fitted.asset.copyright).toContain('vinish.dev');
  expect(fitted.asset.copyright).toContain('Microsoft');
  const reachable = new Set<number>();
  const visit = (index: number) => {
    if (reachable.has(index)) return;
    reachable.add(index);
    for (const c of fitted.nodes[index].children ?? []) visit(c);
  };
  for (const n of fitted.scenes[0].nodes) visit(n);
  for (const [prefix, file] of [
    ['male-default', 'world/hero.glb'],
    ['female-default', 'city/pedestrian-adult-07.glb'],
  ]) {
    const body = glb(file),
      expected = body.skins[0].joints.map((i: number) => body.nodes[i].name);
    const nodes = fitted.nodes.filter((n: { name?: string }) =>
      n.name?.startsWith(prefix + ':'),
    );
    expect(nodes).toHaveLength(15); // 12 independently selected draw parts + 3 body masks.
    for (const n of nodes) {
      expect(reachable.has(fitted.nodes.indexOf(n))).toBe(true);
      expect(n.mesh).toBeTypeOf('number');
      expect(
        fitted.skins[n.skin].joints.map((i: number) => fitted.nodes[i].name),
      ).toEqual(expected);
      for (const pr of fitted.meshes[n.mesh].primitives) {
        expect(pr.attributes.JOINTS_0).toBeTypeOf('number');
        expect(pr.attributes.WEIGHTS_0).toBeTypeOf('number');
      }
    }
  }
});
