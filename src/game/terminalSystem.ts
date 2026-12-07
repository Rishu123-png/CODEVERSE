import * as B from './babylon';
import { CODING_CHALLENGES, type CodingChallenge } from './codingChallenges';
import type { Interaction } from './interactions';
import { groundHeight } from './movement';

interface TerminalNode {
  challenge: CodingChallenge;
  root: B.TransformNode;
  screen: B.Mesh;
  ring: B.Mesh;
  glyph: B.Mesh;
  baseY: number;
}

export function createTerminalSystem(
  scene: B.Scene,
  shadow: B.ShadowGenerator,
  isCompleted: (id: string) => boolean,
  onOpen: (challenge: CodingChallenge) => void,
) {
  const pedestalMat = new B.PBRMaterial('code-terminal-pedestal', scene);
  pedestalMat.albedoColor = B.Color3.FromHexString('#182832');
  pedestalMat.roughness = 0.45;
  pedestalMat.metallic = 0.65;

  const pendingMat = new B.StandardMaterial('code-terminal-pending', scene);
  pendingMat.diffuseColor = B.Color3.FromHexString('#2cc7ff');
  pendingMat.emissiveColor = B.Color3.FromHexString('#1995d8');
  pendingMat.disableLighting = true;

  const doneMat = new B.StandardMaterial('code-terminal-done', scene);
  doneMat.diffuseColor = B.Color3.FromHexString('#5ce0a0');
  doneMat.emissiveColor = B.Color3.FromHexString('#2ca86f');
  doneMat.disableLighting = true;

  const glyphTexture = new B.DynamicTexture(
    'code-terminal-glyph-tex',
    { width: 256, height: 128 },
    scene,
    false,
  );
  glyphTexture.hasAlpha = true;
  const ctx = glyphTexture.getContext();
  ctx.clearRect(0, 0, 256, 128);
  glyphTexture.drawText(
    '</>',
    null,
    88,
    '700 76px monospace',
    '#bceeff',
    'transparent',
    true,
    true,
  );

  const glyphMat = new B.StandardMaterial('code-terminal-glyph-mat', scene);
  glyphMat.diffuseTexture = glyphTexture;
  glyphMat.emissiveTexture = glyphTexture;
  glyphMat.useAlphaFromDiffuseTexture = true;
  glyphMat.backFaceCulling = false;
  glyphMat.disableLighting = true;

  const nodes: TerminalNode[] = CODING_CHALLENGES.map((challenge) => {
    const baseY = groundHeight(challenge.z, challenge.x);
    const root = new B.TransformNode(`terminal-${challenge.id}`, scene);
    root.position.set(challenge.x, baseY, challenge.z);
    root.rotation.y = challenge.yaw;

    const base = B.MeshBuilder.CreateBox(
      `terminal-base-${challenge.id}`,
      { width: 0.72, height: 0.12, depth: 0.56 },
      scene,
    );
    base.parent = root;
    base.position.set(0, 0.06, 0);
    base.material = pedestalMat;
    base.receiveShadows = true;
    base.isPickable = false;

    const column = B.MeshBuilder.CreateBox(
      `terminal-col-${challenge.id}`,
      { width: 0.34, height: 1.12, depth: 0.24 },
      scene,
    );
    column.parent = root;
    column.position.set(0, 0.62, 0);
    column.material = pedestalMat;
    column.receiveShadows = true;
    column.isPickable = false;
    shadow.addShadowCaster(column);

    const screen = B.MeshBuilder.CreateBox(
      `terminal-screen-${challenge.id}`,
      { width: 0.68, height: 0.44, depth: 0.06 },
      scene,
    );
    screen.parent = root;
    screen.position.set(0, 1.24, 0.04);
    screen.rotation.x = -0.35;
    screen.material = isCompleted(challenge.id) ? doneMat : pendingMat;
    screen.isPickable = false;

    const ring = B.MeshBuilder.CreateTorus(
      `terminal-ring-${challenge.id}`,
      { diameter: 1.35, thickness: 0.032, tessellation: 36 },
      scene,
    );
    ring.parent = root;
    ring.position.set(0, 0.03, 0);
    ring.material = isCompleted(challenge.id) ? doneMat : pendingMat;
    ring.isPickable = false;

    const glyph = B.MeshBuilder.CreatePlane(
      `terminal-glyph-${challenge.id}`,
      { width: 0.72, height: 0.36, sideOrientation: B.Mesh.DOUBLESIDE },
      scene,
    );
    glyph.parent = root;
    glyph.position.set(0, 1.85, 0);
    glyph.material = glyphMat;
    glyph.isPickable = false;

    return { challenge, root, screen, ring, glyph, baseY };
  });

  const interactions = (): Interaction[] =>
    nodes.map(({ challenge }) => {
      const completed = isCompleted(challenge.id);
      return {
        id: `terminal-${challenge.id}`,
        kind: 'object',
        position: { x: challenge.x, z: challenge.z },
        radius: 3.0,
        priority: 5,
        targetHeight: 1.35,
        label: completed
          ? `Replay: ${challenge.title}`
          : `Code: ${challenge.title}`,
        hint: completed
          ? `Solved · ${challenge.district} · E to review`
          : `${challenge.difficulty} · +${challenge.xp} XP · E to open terminal`,
        perform: () => onOpen(challenge),
      };
    });

  return {
    interactions,
    update(phase: number, playerX: number, playerZ: number) {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const near =
          Math.hypot(n.challenge.x - playerX, n.challenge.z - playerZ) < 95;
        n.root.setEnabled(near);
        if (!near) continue;
        const done = isCompleted(n.challenge.id);
        const mat = done ? doneMat : pendingMat;
        if (n.screen.material !== mat) n.screen.material = mat;
        if (n.ring.material !== mat) n.ring.material = mat;
        n.glyph.position.y = 1.84 + Math.sin(phase * 2.2 + i) * 0.07;
        n.glyph.rotation.y = phase * 0.7 + i;
        n.ring.scaling.setAll(1 + Math.sin(phase * 2.4 + i) * 0.04);
      }
    },
    dispose() {
      for (const n of nodes) {
        for (const m of n.root.getChildMeshes()) shadow.removeShadowCaster(m);
        n.root.dispose(false, false);
      }
      pedestalMat.dispose();
      pendingMat.dispose();
      doneMat.dispose();
      glyphMat.dispose();
      glyphTexture.dispose();
    },
  };
}
