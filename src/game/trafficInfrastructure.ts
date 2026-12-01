import * as B from './babylon';
import { JUNCTIONS, signalAt, type Junction } from './traffic';
import { SIGNAL_POLES } from './cityLayout';
/** Close-range lamps use shared geometry/materials; poles/signs are resident art. */
export function createTrafficInfrastructure(scene: B.Scene) {
  const material = (name: string, hex: string, emission = false) => {
    const m = new B.PBRMaterial(name, scene);
    m.albedoColor = B.Color3.FromHexString(hex);
    m.roughness = 0.5;
    if (emission) m.emissiveColor = m.albedoColor.scale(0.85);
    return m;
  };
  const materials = [
    material('unlit signal lens', '#18252a'),
    material('signal red', '#e94e35', true),
    material('signal yellow', '#f5b947', true),
    material('signal green', '#77c7ac', true),
  ];
  const sources = materials.map((m, i) => {
    const mesh = B.MeshBuilder.CreateSphere(
      `shared signal lens ${i}`,
      { diameter: 0.19, segments: 8 },
      scene,
    );
    mesh.material = m;
    mesh.isVisible = false;
    mesh.isPickable = false;
    return mesh;
  });
  const active = new Map<
    string,
    {
      j: Junction;
      lamps: {
        axis: 'ew' | 'ns';
        colour: number;
        off: B.InstancedMesh;
        on: B.InstancedMesh;
      }[];
    }
  >();
  return {
    update(_dt: number, time: number, p: { x: number; z: number }) {
      // Residency follows the current position, not a half-second poll phase.
      // A 13m/s car can cross the admission boundary by >6m between polls;
      // identical return positions then used to retain different junction sets.
      // Keep the same 100/145m visual/hysteresis policy and shared resources.
      {
        for (const j of JUNCTIONS) {
          const d = Math.hypot(p.x - j.x, p.z - j.z);
          if (d > 145 && active.has(j.id)) {
            for (const l of active.get(j.id)!.lamps) {
              l.off.dispose();
              l.on.dispose();
            }
            active.delete(j.id);
          }
          if (d > 100 || active.has(j.id)) continue;
          const lamps: {
            axis: 'ew' | 'ns';
            colour: number;
            off: B.InstancedMesh;
            on: B.InstancedMesh;
          }[] = [];
          for (const pole of SIGNAL_POLES.filter((v) => v.junction === j.id))
            for (let c = 1; c <= 3; c++) {
              const off = sources[0].createInstance('unlit ' + j.id),
                on = sources[c].createInstance('lit ' + j.id);
              for (const mesh of [off, on]) {
                mesh.position.set(
                  pole.x + Math.sin(pole.yaw) * 0.14,
                  3.8 - (c - 1) * 0.25,
                  pole.z + Math.cos(pole.yaw) * 0.14,
                );
                mesh.isPickable = false;
              }
              lamps.push({ axis: pole.axis, colour: c, off, on });
            }
          active.set(j.id, { j, lamps });
        }
      }
      for (const { j, lamps } of active.values()) {
        const state = signalAt(time, j);
        for (const l of lamps) {
          const lit =
            { red: 1, yellow: 2, green: 3 }[state[l.axis]] === l.colour;
          l.on.setEnabled(lit);
          l.off.setEnabled(!lit);
        }
      }
    },
    dispose() {
      for (const a of active.values())
        for (const l of a.lamps) {
          l.on.dispose();
          l.off.dispose();
        }
      sources.forEach((s) => s.dispose());
      materials.forEach((m) => m.dispose());
      active.clear();
    },
  };
}
