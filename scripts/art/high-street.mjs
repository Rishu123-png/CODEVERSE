// Human-scale mixed-use frontage. Ground-floor bays have real recesses,
// mullions, goods/counters and soffits; upper homes step above each tenancy.
// Shared batches are parcel/material owned by the normal district streamer.
export function highStreet({ p, box, quad, cylinder, tube, M, materials }) {
  const { id, x, z, w, d, h } = p;
  const {
    chalk,
    contextBrick,
    concrete,
    copper,
    clearWindow,
    darkWindow,
    terracotta,
    shopSigns,
    shopFabrics,
  } = materials;
  const bays = Math.max(3, Math.round(w / 7.5)),
    pitch = w / bays;
  const front = z + d / 2;
  box(
    id + ' continuous pedestrian apron',
    [x, -0.035, front + 2.1],
    [w + 1, 0.06, 4.2],
    M.stone,
    0,
    0.6,
  );
  box(
    id + ' occupied rear wall',
    [x, h / 2, z - d / 2 + 0.18],
    [w, h, 0.36],
    contextBrick,
  );
  box(id + ' upper floor', [x, 3.65, z], [w, 0.28, d], concrete);
  box(id + ' roof deck', [x, h - 0.25, z], [w, 0.22, d], copper);
  for (const side of [-1, 1])
    box(
      id + ' end wall',
      [x + side * (w / 2 - 0.18), h / 2, z],
      [0.36, h, d],
      contextBrick,
    );
  for (let b = 0; b < bays; b++) {
    const X = x - w / 2 + (b + 0.5) * pitch;
    const variant = (b + Math.round(Math.abs(x) / 36)) % 3;
    const skin = [chalk, contextBrick, terracotta][variant];
    const top = h + (b % 3 === 0 ? 0.45 : 0);
    // Individual party walls, shopfront recess and a continuous covered threshold.
    box(
      id + ' party wall',
      [X - pitch / 2 + 0.12, 1.8, z],
      [0.24, 3.6, d],
      skin,
    );
    box(
      id + ' shop floor',
      [X, 0.015, z],
      [pitch - 0.25, 0.05, d - 0.35],
      M.basalt,
      0,
      0.7,
    );
    box(
      id + ' upper home wall',
      [X, (3.8 + top) / 2, z],
      [pitch - 0.06, top - 3.8, d - 0.1],
      skin,
    );
    box(
      id + ' recessed shop ceiling',
      [X, 3.4, z],
      [pitch - 0.15, 0.15, d],
      M.back,
    );
    box(
      id + ' fascia',
      [X, 3.04, front - 0.36],
      [pitch - 0.32, 0.64, 0.32],
      M.dark,
    );
    const sign =
      shopSigns[(b + Math.round(Math.abs(x) / 18)) % shopSigns.length];
    quad(
      id + ' original shop identity',
      [
        [X - pitch * 0.41, 2.8, front - 0.19],
        [X + pitch * 0.41, 2.8, front - 0.19],
        [X + pitch * 0.41, 3.28, front - 0.19],
        [X - pitch * 0.41, 3.28, front - 0.19],
      ],
      sign,
    );
    box(
      id + ' reveal left',
      [X - pitch / 2 + 0.27, 1.4, front - 0.4],
      [0.3, 2.8, 0.85],
      skin,
    );
    box(
      id + ' reveal right',
      [X + pitch / 2 - 0.27, 1.4, front - 0.4],
      [0.3, 2.8, 0.85],
      skin,
    );
    box(
      id + ' recessed glazing',
      [X, 1.4, front - 0.85],
      [pitch - 0.9, 2.55, 0.045],
      clearWindow,
    );
    const doorX = X + pitch * 0.23;
    for (const dx of [-pitch * 0.42, 0, pitch * 0.42])
      box(
        id + ' shopfront mullion',
        [X + dx, 1.4, front - 0.79],
        [0.06, 2.65, 0.08],
        M.dark,
      );
    box(
      id + ' door jamb',
      [doorX, 1.2, front - 0.77],
      [0.055, 2.4, 0.09],
      M.trim,
    );
    box(
      id + ' door top',
      [doorX + pitch * 0.105, 2.4, front - 0.77],
      [pitch * 0.21, 0.055, 0.09],
      M.trim,
    );
    tube(
      id + ' door pull',
      [doorX + 0.12, 0.9, front - 0.67],
      [doorX + 0.12, 1.3, front - 0.67],
      0.018,
      M.steel,
    );
    box(
      id + ' display counter',
      [X - pitch * 0.13, 0.56, front - 1.65],
      [pitch * 0.49, 1.1, 0.7],
      M.wood,
    );
    box(
      id + ' display top',
      [X - pitch * 0.13, 1.13, front - 1.65],
      [pitch * 0.51, 0.055, 0.74],
      M.stone,
    );
    // Shelving is inside the shop, not floating decoration on the pavement.
    for (let y = 0.55; y < 2.6; y += 0.55) {
      box(
        id + ' shop shelf',
        [X, y, z - d * 0.3],
        [pitch - 0.8, 0.06, 0.4],
        M.wood,
      );
      for (let c = 0; c < 5; c++)
        box(
          id + ' shop goods',
          [X - pitch * 0.33 + c * pitch * 0.16, y + 0.16, z - d * 0.3],
          [0.22 + (c % 2) * 0.12, 0.25, 0.24],
          [M.wood, terracotta, M.back][(b + c) % 3],
        );
    }
    // Sloping fabric awning: shallow roof, scallop band and visible supports.
    const fabric = shopFabrics[variant];
    quad(
      id + ' awning',
      [
        [X - pitch * 0.46, 2.7, front + 0.05],
        [X + pitch * 0.46, 2.7, front + 0.05],
        [X + pitch * 0.46, 2.43, front + 1.35],
        [X - pitch * 0.46, 2.43, front + 1.35],
      ],
      fabric,
    );
    box(
      id + ' awning hem',
      [X, 2.38, front + 1.35],
      [pitch * 0.92, 0.12, 0.035],
      fabric,
    );
    for (const side of [-1, 1])
      tube(
        id + ' awning stays',
        [X + side * pitch * 0.43, 2.7, front + 0.02],
        [X + side * pitch * 0.43, 2.43, front + 1.35],
        0.018,
        M.dark,
      );
    // Windows are set into their own contrasting surrounds. Recess is modelled,
    // not a coplanar pane fighting with the wall at every camera movement.
    for (let y = 5.05; y < top - 1; y += 2.9)
      for (const side of [-1, 1]) {
        const U = X + side * pitch * 0.22;
        box(
          id + ' window surround',
          [U, y, front + 0.05],
          [pitch * 0.34, 1.78, 0.2],
          chalk,
        );
        box(
          id + ' window shadow reveal',
          [U, y, front + 0.165],
          [pitch * 0.29, 1.5, 0.035],
          M.dark,
        );
        box(
          id + ' window pane',
          [U, y, front + 0.19],
          [pitch * 0.26, 1.36, 0.025],
          darkWindow,
        );
        box(
          id + ' window centre bar',
          [U, y, front + 0.22],
          [0.045, 1.4, 0.05],
          M.trim,
        );
        box(
          id + ' sill',
          [U, y - 0.8, front + 0.19],
          [pitch * 0.37, 0.12, 0.4],
          chalk,
        );
      }
    box(id + ' cornice', [X, top, front], [pitch - 0.02, 0.22, 0.55], chalk);
    if (b % 2 === 0) {
      // Shallow pitched roof with a different skyline from the flat-roof shops.
      const ridge = top + 1.4;
      for (const side of [-1, 1])
        quad(
          id + ' roof pitches',
          [
            [X - pitch * 0.5, top, z + side * d * 0.52],
            [X + pitch * 0.5, top, z + side * d * 0.52],
            [X + pitch * 0.5, ridge, z],
            [X - pitch * 0.5, ridge, z],
          ],
          copper,
        );
      for (const side of [-1, 1])
        quad(
          id + ' roof gable',
          [
            [X + side * pitch * 0.49, top, z - d * 0.5],
            [X + side * pitch * 0.49, ridge, z],
            [X + side * pitch * 0.49, top, z + d * 0.5],
            [X + side * pitch * 0.49, top, z + d * 0.5],
          ],
          skin,
        );
    } else
      box(id + ' parapet', [X, top + 0.24, front], [pitch, 0.45, 0.24], skin);
    if (variant === 0) {
      const U = X - pitch * 0.23;
      cylinder(
        id + ' cafe table',
        [U, 0.73, front + 1.9],
        0.48,
        0.07,
        M.wood,
        20,
      );
      cylinder(
        id + ' cafe table stem',
        [U, 0.36, front + 1.9],
        0.05,
        0.72,
        M.dark,
        10,
      );
      // Tight furniture zone keeps the outer, connected footway unobstructed.
      for (const side of [-1, 1]) {
        cylinder(
          id + ' cafe stool',
          [U + side * 0.65, 0.48, front + 1.9],
          0.22,
          0.06,
          M.wood,
          16,
        );
        cylinder(
          id + ' cafe stool stem',
          [U + side * 0.65, 0.24, front + 1.9],
          0.04,
          0.48,
          M.dark,
          8,
        );
      }
    }
  }
}
