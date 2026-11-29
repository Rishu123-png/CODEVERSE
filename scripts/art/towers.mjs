// Authored tower families: split research blades, chamfered laboratory lantern,
// a bronze diagrid spire, masonry hotel and broad waterfront office terraces.
export function towerDesign({ p, box, quad, tube, elevation, materials, M }) {
  const { id, x, z, w, d, h } = p;
  const { chalk, concrete, copper, clearWindow, darkWindow, contextBrick } =
    materials;
  const hotel = id === 'Station Hotel' || p.family === 'hotel',
    split = id === 'Meridian Research' || p.family === 'split',
    diagrid = id === 'Innovation House' || p.family === 'diagrid',
    lantern = id === 'Photon Laboratories' || p.family === 'lantern';
  const podium = hotel ? 5.2 : 6.2;
  elevation(
    id + ' active podium',
    x,
    z,
    w,
    d,
    podium,
    hotel ? contextBrick : concrete,
    'library',
  );
  // Roof terraces are occupied setbacks, not nested full-height facade shells.
  const volumes = hotel
    ? [
        [x, z, w * 0.88, d * 0.82, podium, h * 0.65 - podium],
        [x, z - 1, w * 0.66, d * 0.64, h * 0.65 + 0.12, h * 0.35 - 0.12],
      ]
    : split
      ? [
          [x - w * 0.23, z - 1, w * 0.34, d * 0.75, podium, h - podium],
          [x + w * 0.23, z + 1, w * 0.34, d * 0.75, podium, h * 0.82 - podium],
        ]
      : diagrid
        ? [[x, z, w * 0.78, d * 0.76, podium, h - podium]]
        : lantern
          ? [[x, z, w * 0.8, d * 0.78, podium, h - podium]]
          : [
              [x, z, w * 0.88, d * 0.82, podium, h * 0.68 - podium],
              [
                x - w * 0.08,
                z - d * 0.08,
                w * 0.68,
                d * 0.6,
                h * 0.68 + 0.12,
                h * 0.32 - 0.12,
              ],
            ];
  if (split) {
    box(
      id + ' enclosed skybridge',
      [x, h * 0.55, z],
      [w * 0.3, 3.5, d * 0.32],
      M.dark,
    );
    box(
      id + ' skybridge roof',
      [x, h * 0.55 + 1.9, z],
      [w * 0.34, 0.25, d * 0.38],
      copper,
    );
  }
  for (const [tier, [X, Z, W, D, base, H]] of volumes.entries()) {
    if (hotel) {
      elevation(
        id + ' masonry hotel ' + tier,
        X,
        Z,
        W,
        D,
        H,
        contextBrick,
        'brick',
        base,
      );
    } else {
      const bevel = lantern ? W * 0.17 : diagrid ? W * 0.09 : 0.65;
      // Clockwise chamfered plan; no fake round glass boxes or full-height walls
      // immediately behind the outer glass. Floors, ceilings and deep core shade it.
      const plan = [
        [-W / 2 + bevel, -D / 2],
        [W / 2 - bevel, -D / 2],
        [W / 2, -D / 2 + bevel],
        [W / 2, D / 2 - bevel],
        [W / 2 - bevel, D / 2],
        [-W / 2 + bevel, D / 2],
        [-W / 2, D / 2 - bevel],
        [-W / 2, -D / 2 + bevel],
      ];
      box(
        id + ' recessed circulation core ' + tier,
        [X, base + H / 2, Z],
        [Math.max(2, W - 8), H, Math.max(2, D - 8)],
        M.dark,
      );
      const floors = Math.ceil(H / 3.7),
        floorH = H / floors;
      for (let floor = 0; floor < floors; floor++) {
        const Y = base + floor * floorH;
        for (let v = 0; v < plan.length; v++) {
          const a = plan[v],
            b = plan[(v + 1) % plan.length];
          quad(
            id + ' interior floor ' + tier,
            [
              [X, Y + 0.24, Z],
              [X + b[0], Y + 0.24, Z + b[1]],
              [X + a[0], Y + 0.24, Z + a[1]],
              [X, Y + 0.24, Z],
            ],
            concrete,
          );
          quad(
            id + ' interior ceiling ' + tier,
            [
              [X, Y, Z],
              [X + a[0], Y, Z + a[1]],
              [X + b[0], Y, Z + b[1]],
              [X, Y, Z],
            ],
            M.back,
          );
        }
        for (let edge = 0; edge < plan.length; edge++) {
          const a = plan[edge],
            b = plan[(edge + 1) % plan.length],
            length = Math.hypot(b[0] - a[0], b[1] - a[1]),
            bays = Math.max(1, Math.round(length / (lantern ? 2.5 : 2.9)));
          const at = (t, y) => [
            X + a[0] + (b[0] - a[0]) * t,
            y,
            Z + a[1] + (b[1] - a[1]) * t,
          ];
          for (let bay = 0; bay < bays; bay++) {
            const lo = (bay + 0.024) / bays,
              hi = (bay + 0.976) / bays;
            quad(
              id + ' single surface curtain glass ' + tier,
              [
                at(lo, Y + 0.29),
                at(lo, Y + floorH - 0.12),
                at(hi, Y + floorH - 0.12),
                at(hi, Y + 0.29),
              ],
              (bay + floor * 3) % 7 === 0 ? darkWindow : clearWindow,
            );
            tube(
              id + ' curtain mullion ' + tier,
              at(bay / bays, Y + 0.2),
              at(bay / bays, Y + floorH),
              lantern ? 0.045 : 0.055,
              M.dark,
              6,
            );
            // Varied blinds belong behind glass, never an opaque outer veil.
            if ((bay + floor * 5 + edge * 3) % 9 === 0) {
              const t = (bay + 0.5) / bays,
                pos = at(t, Y + floorH * 0.83),
                inset = 0.26;
              pos[0] += ((X - pos[0]) * inset) / (W / 2);
              pos[2] += ((Z - pos[2]) * inset) / (D / 2);
              box(
                id + ' recessed roller shade ' + tier,
                pos,
                [
                  Math.abs(b[0] - a[0]) / bays + 0.06,
                  floorH * 0.25,
                  Math.abs(b[1] - a[1]) / bays + 0.06,
                ],
                chalk,
              );
            }
          }
          tube(
            id + ' horizontal bronze rail ' + tier,
            at(0, Y + floorH - 0.06),
            at(1, Y + floorH - 0.06),
            0.065,
            lantern ? copper : M.dark,
            6,
          );
        }
      }
      if (diagrid) {
        for (const side of [-1, 1])
          for (let y = base; y < base + H - 0.5; y += 14.8) {
            const top = Math.min(base + H, y + 14.8),
              zz = Z + side * (D / 2 + 0.22),
              half = W * 0.4;
            tube(
              id + ' structural bronze diagrid',
              [X - half, y, zz],
              [X + half, top, zz],
              0.13,
              copper,
              8,
            );
            tube(
              id + ' structural bronze diagrid',
              [X + half, y, zz],
              [X - half, top, zz],
              0.13,
              copper,
              8,
            );
          }
      }
    }
    box(
      id + ' roof terrace coping ' + tier,
      [X, base + H + 0.12, Z],
      [W + 0.5, 0.24, D + 0.5],
      chalk,
    );
    for (const side of [-1, 1]) {
      box(
        id + ' planted roof trough ' + tier,
        [X + side * (W / 2 - 1), base + H + 0.52, Z],
        [0.8, 0.75, D * 0.7],
        M.soil,
      );
      box(
        id + ' roof garden foliage ' + tier,
        [X + side * (W / 2 - 1), base + H + 0.94, Z],
        [0.64, 0.3, D * 0.66],
        M.grass,
      );
    }
    // Roof railings are offset from coping, not coplanar glass sheets.
    tube(
      id + ' terrace bronze handrail',
      [X - W / 2, base + H + 1.1, Z + D / 2],
      [X + W / 2, base + H + 1.1, Z + D / 2],
      0.045,
      M.dark,
      6,
    );
  }
  box(
    id + ' entrance floating canopy',
    [x, 4.5, z + d / 2 + 1.3],
    [w * 0.46, 0.2, 3],
    M.dark,
  );
  for (const dx of [-w * 0.2, w * 0.2])
    box(
      id + ' portico column',
      [x + dx, 2.2, z + d / 2 + 2.3],
      [0.18, 4.4, 0.18],
      copper,
    );
  const crownW = diagrid ? w * 0.5 : w * 0.26,
    crownH = lantern ? 3.2 : 2.2;
  box(
    id + ' screened roof mechanical room',
    [x, h + crownH / 2 + 0.25, z],
    [crownW, crownH, d * 0.24],
    M.dark,
  );
  for (let u = -crownW * 0.55; u < crownW * 0.56; u += 0.7)
    box(
      id + ' crown vertical screen',
      [x + u, h + crownH / 2 + 0.3, z + d * 0.14],
      [0.12, crownH + 0.5, 0.18],
      copper,
    );
}
