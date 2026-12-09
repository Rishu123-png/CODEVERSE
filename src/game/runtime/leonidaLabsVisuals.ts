import * as B from '../babylon';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { CombatGuard } from '../combatSystem';
import {
  CODEVERSE_HQ_POS,
  LAB_FACILITIES,
  PLAZA_ACADEMY_PORTAL,
  RADAR_JAMMERS,
  type LabFacility,
} from '../labHeists';
import { groundHeight } from '../movement';
import { loadStreamedAsset } from '../streamedAsset';
import type { CodingChallenge } from '../codingChallenges';

interface GuardVisual {
  guard: CombatGuard;
  root: B.TransformNode;
  bodyMat: B.StandardMaterial;
  hpBar: B.Mesh;
}

/** Places CodeVerse HQ portals, Secret/Army Labs, Drive 3D Army/Police assets,
 * and animated melee guard visuals without stalling startup. */
export function createLeonidaLabsVisuals(
  scene: B.Scene,
  signal: AbortSignal,
  guards: CombatGuard[],
) {
  const root = new B.TransformNode('leonida-labs-root', scene);
  const ownedContainers: AssetContainer[] = [];
  const materials: B.Material[] = [];
  let disposed = false;

  const cyanMat = new B.StandardMaterial('lab-cyan', scene);
  cyanMat.emissiveColor = B.Color3.FromHexString('#00e5ff');
  cyanMat.disableLighting = true;
  materials.push(cyanMat);

  const alarmMat = new B.StandardMaterial('lab-alarm', scene);
  alarmMat.emissiveColor = B.Color3.FromHexString('#ff2a4d');
  alarmMat.disableLighting = true;
  materials.push(alarmMat);

  const hqMat = new B.StandardMaterial('hq-portal-mat', scene);
  hqMat.emissiveColor = B.Color3.FromHexString('#ff4fd8');
  hqMat.disableLighting = true;
  materials.push(hqMat);

  const terminalMat = new B.StandardMaterial('lab-pedestal-mat', scene);
  terminalMat.diffuseColor = B.Color3.FromHexString('#1a2a38');
  materials.push(terminalMat);

  const beacons: B.Mesh[] = [];

  // CodeVerse HQ Entrance & Plaza Shuttle beacons
  for (const [idx, portal] of [
    CODEVERSE_HQ_POS,
    PLAZA_ACADEMY_PORTAL,
  ].entries()) {
    const ring = B.MeshBuilder.CreateTorus(
      `academy-portal-${idx}`,
      { diameter: 2.8, thickness: 0.12, tessellation: 28 },
      scene,
    );
    ring.parent = root;
    ring.position.set(
      portal.x,
      groundHeight(portal.z, portal.x) + 0.1,
      portal.z,
    );
    ring.material = hqMat;
    ring.isPickable = false;

    const pillar = B.MeshBuilder.CreateCylinder(
      `academy-beacon-${idx}`,
      { diameter: 0.25, height: 3.4, tessellation: 12 },
      scene,
    );
    pillar.parent = root;
    pillar.position.set(
      portal.x,
      groundHeight(portal.z, portal.x) + 1.7,
      portal.z,
    );
    pillar.material = cyanMat;
    pillar.visibility = 0.35;
    pillar.isPickable = false;
    beacons.push(ring);
  }

  // Lab terminals & alarm domes
  const labBeacons = new Map<string, B.Mesh>();
  for (const lab of LAB_FACILITIES) {
    const y = groundHeight(lab.terminalPos.z, lab.terminalPos.x);
    const desk = B.MeshBuilder.CreateBox(
      `lab-term-${lab.id}`,
      { width: 0.9, height: 1.25, depth: 0.65 },
      scene,
    );
    desk.parent = root;
    desk.position.set(lab.terminalPos.x, y + 0.62, lab.terminalPos.z);
    desk.material = terminalMat;
    desk.isPickable = false;

    const orb = B.MeshBuilder.CreateSphere(
      `lab-alarm-orb-${lab.id}`,
      { diameter: 0.65, segments: 10 },
      scene,
    );
    orb.parent = root;
    orb.position.set(lab.terminalPos.x, y + 2.25, lab.terminalPos.z);
    orb.material = lab.kind === 'army-lab' ? alarmMat : cyanMat;
    orb.isPickable = false;
    labBeacons.set(lab.id, orb);
  }

  for (const j of RADAR_JAMMERS) {
    const y = groundHeight(j.z, j.x);
    const jamBox = B.MeshBuilder.CreateBox(
      `jammer-${j.id}`,
      { width: 0.6, height: 1.15, depth: 0.5 },
      scene,
    );
    jamBox.parent = root;
    jamBox.position.set(j.x, y + 0.58, j.z);
    jamBox.material = cyanMat;
    jamBox.isPickable = false;
  }

  // Stylized fallback guard visuals (automatically upgraded when Drive police-officer.glb arrives)
  const guardVisuals: GuardVisual[] = guards.map((g) => {
    const gRoot = new B.TransformNode(`guard-vis-${g.id}`, scene);
    gRoot.parent = root;
    const mat = new B.StandardMaterial(`guard-mat-${g.id}`, scene);
    mat.diffuseColor = B.Color3.FromHexString(
      g.role === 'army-heavy' ? '#2c4a2e' : '#1b3b6f',
    );
    mat.emissiveColor = B.Color3.Black();
    materials.push(mat);

    const torso = B.MeshBuilder.CreateCapsule(
      `guard-capsule-${g.id}`,
      { radius: 0.34, height: 1.72 },
      scene,
    );
    torso.parent = gRoot;
    torso.position.y = 0.86;
    torso.material = mat;
    torso.isPickable = false;

    const visor = B.MeshBuilder.CreateBox(
      `guard-visor-${g.id}`,
      { width: 0.38, height: 0.14, depth: 0.25 },
      scene,
    );
    visor.parent = gRoot;
    visor.position.set(0, 1.48, 0.22);
    visor.material = g.role === 'army-heavy' ? alarmMat : cyanMat;
    visor.isPickable = false;

    const hpBar = B.MeshBuilder.CreateBox(
      `guard-hp-${g.id}`,
      { width: 0.85, height: 0.08, depth: 0.06 },
      scene,
    );
    hpBar.parent = gRoot;
    hpBar.position.set(0, 2.05, 0);
    hpBar.material = alarmMat;
    hpBar.isPickable = false;

    return { guard: g, root: gRoot, bodyMat: mat, hpBar };
  });

  // Deployed APC node outside CodeVerse HQ once unlocked
  let apcNode: B.TransformNode | null = null;
  let apcParkedNode: B.TransformNode | null = null;

  // Non-blocking background streaming of Google Drive Army & Police 3D models
  const streamDriveModels = async () => {
    const tryLoad = async (url: string) => {
      try {
        const c = await loadStreamedAsset(url, scene, signal);
        if (disposed || signal.aborted || scene.isDisposed) {
          c.dispose();
          return null;
        }
        ownedContainers.push(c);
        return c;
      } catch {
        return null;
      }
    };

    const [outpost, apc, mine, officer] = await Promise.all([
      tryLoad('/assets/leonida/artillery-observation-post.glb'),
      tryLoad('/assets/leonida/apc-8x8.glb'),
      tryLoad('/assets/leonida/anti-tank-mine.glb'),
      tryLoad('/assets/leonida/police-officer.glb'),
    ]);

    if (disposed || signal.aborted || scene.isDisposed) return;

    if (outpost) {
      outpost.addAllToScene();
      const post = new B.TransformNode('army-lab-outpost', scene);
      post.parent = root;
      for (const n of outpost.rootNodes) n.parent = post;
      const army = LAB_FACILITIES.find((l) => l.kind === 'army-lab')!;
      post.position.set(army.x, groundHeight(army.z, army.x), army.z);
      post.scaling.setAll(0.92);
      for (const m of post.getChildMeshes()) {
        m.isPickable = false;
        m.receiveShadows = true;
      }
    }

    if (mine) {
      const army = LAB_FACILITIES.find((l) => l.kind === 'army-lab')!;
      const offsets = [
        [-6, -4],
        [6, -4],
        [-7, 4],
        [7, 4],
      ];
      for (const [ox, oz] of offsets) {
        const copy = mine.instantiateModelsToScene(
          (n) => `army-mine-${ox}-${oz}-${n}`,
          false,
        );
        const mRoot = new B.TransformNode(`mine-${ox}-${oz}`, scene);
        mRoot.parent = root;
        for (const n of copy.rootNodes) n.parent = mRoot;
        mRoot.position.set(
          army.x + ox,
          groundHeight(army.z + oz, army.x + ox),
          army.z + oz,
        );
        mRoot.scaling.setAll(0.75);
        for (const m of mRoot.getChildMeshes()) m.isPickable = false;
      }
    }

    if (apc) {
      // Static armored APC showcase parked outside Fort Leonida Army Lab
      const army = LAB_FACILITIES.find((l) => l.kind === 'army-lab')!;
      const parkedCopy = apc.instantiateModelsToScene(
        (n) => `army-parked-apc-${n}`,
        false,
      );
      apcParkedNode = new B.TransformNode('army-apc-parked', scene);
      apcParkedNode.parent = root;
      for (const n of parkedCopy.rootNodes) n.parent = apcParkedNode;
      apcParkedNode.position.set(
        army.x + 6.5,
        groundHeight(army.z + 7, army.x + 6.5),
        army.z + 7,
      );
      apcParkedNode.rotation.y = Math.PI / 3;
      for (const m of apcParkedNode.getChildMeshes()) m.isPickable = false;

      // HQ deployable APC (hidden until unlocked/deployed)
      const hqCopy = apc.instantiateModelsToScene(
        (n) => `hq-deploy-apc-${n}`,
        false,
      );
      apcNode = new B.TransformNode('hq-apc-deployed', scene);
      apcNode.parent = root;
      for (const n of hqCopy.rootNodes) n.parent = apcNode;
      apcNode.position.set(
        CODEVERSE_HQ_POS.x - 5,
        groundHeight(CODEVERSE_HQ_POS.z + 4, CODEVERSE_HQ_POS.x - 5),
        CODEVERSE_HQ_POS.z + 4,
      );
      apcNode.setEnabled(false);
      for (const m of apcNode.getChildMeshes()) m.isPickable = false;
    }

    if (officer && !officer.rootNodes.some((n) => n.parent !== null)) {
      for (const gv of guardVisuals) {
        const copy = officer.instantiateModelsToScene(
          (n) => `officer-${gv.guard.id}-${n}`,
          false,
        );
        for (const child of gv.root.getChildMeshes()) {
          if (child !== gv.hpBar) child.setEnabled(false);
        }
        const rigHolder = new B.TransformNode(
          `officer-rig-${gv.guard.id}`,
          scene,
        );
        rigHolder.parent = gv.root;
        rigHolder.scaling.setAll(0.95);
        for (const n of copy.rootNodes) n.parent = rigHolder;
        for (const m of rigHolder.getChildMeshes()) m.isPickable = false;
      }
    }
  };
  void streamDriveModels();

  return {
    spawnApcOutsideHq() {
      if (apcNode) apcNode.setEnabled(true);
    },
    update(phase: number, alarmActive: boolean) {
      for (const b of beacons) {
        b.scaling.setAll(1 + Math.sin(phase * 3) * 0.08);
      }
      alarmMat.emissiveColor.set(
        alarmActive ? 0.55 + Math.abs(Math.sin(phase * 9)) * 0.45 : 0.8,
        alarmActive ? 0.06 : 0.16,
        alarmActive ? 0.12 : 0.3,
      );
      for (const gv of guardVisuals) {
        const g = gv.guard;
        const alive = g.hp > 0;
        gv.root.setEnabled(alive);
        if (!alive) continue;
        gv.root.position.set(g.x, groundHeight(g.z, g.x), g.z);
        gv.root.rotation.y = g.yaw;
        gv.hpBar.scaling.x = Math.max(0.05, g.hp / g.maxHp);
        gv.bodyMat.emissiveColor.set(g.hitFlash > 0 ? 0.9 : 0, 0, 0);
      }
    },
    interactions(
      playerPos: { x: number; z: number },
      openAcademy: () => void,
      openHackChallenge: (
        challenge: CodingChallenge,
        kind: 'lab' | 'jammer',
        lab?: LabFacility,
      ) => void,
    ) {
      const list: {
        kind: 'door' | 'object';
        id: string;
        label: string;
        hint: string;
        position: { x: number; z: number };
        radius: number;
        priority: number;
        perform: () => boolean;
      }[] = [];

      for (const [idx, portal] of [
        CODEVERSE_HQ_POS,
        PLAZA_ACADEMY_PORTAL,
      ].entries()) {
        if (Math.hypot(playerPos.x - portal.x, playerPos.z - portal.z) < 4.8) {
          list.push({
            kind: 'door',
            id: `enter-academy-hq-${idx}`,
            label: 'Enter CodeVerse HQ (Learn & Garage)',
            hint: 'Learn coding from zero & upgrade vehicles · E to enter',
            position: portal,
            radius: 4.8,
            priority: 6,
            perform: () => {
              openAcademy();
              return true;
            },
          });
        }
      }

      for (const lab of LAB_FACILITIES) {
        if (
          Math.hypot(
            playerPos.x - lab.terminalPos.x,
            playerPos.z - lab.terminalPos.z,
          ) < 4.5
        ) {
          list.push({
            kind: 'object',
            id: `hack-${lab.id}`,
            label: `Hack ${lab.name} (+$${lab.rewardCash})`,
            hint: `Triggers ${lab.wantedStarsOnBreach}★ pursuit · E to hack`,
            position: lab.terminalPos,
            radius: 4.5,
            priority: 5,
            perform: () => {
              openHackChallenge(lab.challenge, 'lab', lab);
              return true;
            },
          });
        }
      }

      for (const jam of RADAR_JAMMERS) {
        if (Math.hypot(playerPos.x - jam.x, playerPos.z - jam.z) < 4.2) {
          list.push({
            kind: 'object',
            id: jam.id,
            label: 'Hack Police Radar Jammer (-2 Stars)',
            hint: 'Solve quick hack to clear wanted stars · E to hack',
            position: jam,
            radius: 4.2,
            priority: 6,
            perform: () => {
              openHackChallenge(jam.challenge, 'jammer');
              return true;
            },
          });
        }
      }
      return list;
    },
    dispose() {
      disposed = true;
      root.dispose();
      materials.forEach((m) => m.dispose());
      ownedContainers.splice(0).forEach((c) => c.dispose());
    },
  };
}
