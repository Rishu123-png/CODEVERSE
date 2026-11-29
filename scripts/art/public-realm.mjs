// Original authored amenities follow real parcel fronts and shared collision data.
export function publicRealm({ box, quad, cylinder, M, pavers, layout }) {
  for (const p of layout.WORLD_PARCELS) {
    if (
      p.district === 'Harbour Works' ||
      p.style === 'shoprow' ||
      p.style === 'park'
    )
      continue;
    const front = p.z + p.d / 2;
    // Material transition replaces the featureless lawn immediately at each entrance.
    box(
      p.id + ' apron',
      [p.x, -0.012, front + 1.8],
      [p.w + 2, 0.06, 3.6],
      pavers[2],
      0,
      0.75,
    );
    for (const side of [-1, 1]) {
      const x = p.x + side * (p.w * 0.36);
      box(
        p.id + ' planted seat wall',
        [x, 0.22, front + 1.3],
        [3.6, 0.44, 0.65],
        M.stone,
      );
      box(
        p.id + ' timber seat cap',
        [x, 0.47, front + 1.3],
        [3.5, 0.065, 0.7],
        M.wood,
      );
      box(
        p.id + ' border planting soil',
        [x, 0.28, front - 0.4],
        [4, 0.5, 1.1],
        M.soil,
      );
      // Curved ribbon leaves rather than box hedges or bare planter soil.
      for (let clump = 0; clump < 9; clump++)
        for (let leaf = 0; leaf < 5; leaf++) {
          const X = x - 1.7 + clump * 0.42,
            Z = front - 0.4 + Math.sin(clump * 4.3) * 0.27,
            angle = leaf * 2.399 + clump * 0.8,
            height = 0.38 + (clump % 3) * 0.1;
          const at = (t, side) => [
            X +
              Math.cos(angle) * t * t * 0.24 +
              Math.sin(angle) * side * 0.026 * (1 - t),
            0.54 + height * t,
            Z +
              Math.sin(angle) * t * t * 0.24 -
              Math.cos(angle) * side * 0.026 * (1 - t),
          ];
          for (let segment = 0; segment < 3; segment++) {
            const t = segment / 3,
              next = (segment + 1) / 3,
              q = [at(t, -1), at(t, 1), at(next, 1), at(next, -1)];
            quad(p.id + ' ornamental planting leaves', q, M.grass);
            quad(
              p.id + ' ornamental planting leaf backs',
              [...q].reverse(),
              M.grass,
            );
          }
        }
    }
  }
  for (const p of layout.EXTENSION_PARKING) {
    const name = p.owner + ' ';
    box(
      name + 'parking forecourt',
      [p.x, -0.026, p.z],
      [13, 0.045, 7],
      M.asphalt,
    );
    for (const dx of [-4.2, -1.4, 1.4, 4.2])
      box(
        name + 'parking bay stripe',
        [p.x + dx, 0.002, p.z],
        [0.1, 0.008, 5.7],
        M.paint,
      );
  }
  for (const p of layout.EXTENSION_PARKS) {
    const name = p.id + ' ';
    for (const side of [-1, 1]) {
      box(
        name + 'garden loop east west',
        [p.x, -0.012, p.z + side * (p.d / 2 - 5)],
        [p.w - 8, 0.06, 2.6],
        pavers[3],
      );
      box(
        name + 'garden loop north south',
        [p.x + side * (p.w / 2 - 5), -0.012, p.z],
        [2.6, 0.06, p.d - 8],
        pavers[3],
      );
    }
    box(
      name + 'cross park access',
      [p.x, -0.01, p.z],
      [p.w + 12, 0.065, 2.4],
      pavers[2],
    );
    box(
      name + 'cross park avenue',
      [p.x, -0.008, p.z],
      [2.4, 0.07, p.d + 12],
      pavers[2],
    );
    for (const side of [-1, 1]) {
      box(
        name + 'flower bed soil',
        [p.x + side * 8, 0.08, p.z - 9],
        [7, 0.14, 5],
        M.soil,
      );
      for (let t = 0; t < 5; t++)
        cylinder(
          name + 'ornamental grasses',
          [p.x + side * 8 + (t - 2) * 1.1, 0.35, p.z - 9],
          0.22,
          0.5 + (t % 3) * 0.13,
          M.grass,
        );
    }
  }
  // A real, connected southern promenade, not an empty extension of movement bounds.
  box(
    'Southbank continuous pedestrian promenade',
    [0, -0.025, 298],
    [526, 0.05, 12],
    pavers[0],
    0,
    0.55,
  );
  box(
    'Southbank basalt promenade edge',
    [0, 0.02, 304],
    [526, 0.1, 0.35],
    M.basalt,
  );
  for (const x of [
    -224, -188, -152, -116, -80, -44, -8, 28, 64, 100, 136, 172, 208, 240,
  ]) {
    box('Southbank tree grille', [x, 0.015, 294], [2.8, 0.03, 2.8], M.dark);
    for (let i = -5; i <= 5; i++)
      box(
        'Southbank tree grille bars',
        [x + i * 0.22, 0.04, 294],
        [0.06, 0.04, 2.6],
        M.steel,
      );
  }
  for (const p of layout.PUBLIC_SEATS) {
    const owner = layout.EXTENSION_PARKS.find(
      (park) => Math.abs(p.x - park.x) < park.w / 2 && p.z === park.z,
    );
    const prefix = owner ? owner.id + ' ' : 'public promenade ';
    box(prefix + 'bench seat', [p.x, 0.48, p.z], [p.w, 0.12, p.d], M.wood);
    box(
      prefix + 'bench back',
      [p.x, 0.84, p.z - 0.28],
      [p.w, 0.55, 0.09],
      M.wood,
    );
    for (const dx of [-0.8, 0.8])
      box(
        prefix + 'bench steel frame',
        [p.x + dx, 0.24, p.z],
        [0.07, 0.48, 0.5],
        M.dark,
      );
  }
  // Detailed park paths, stepped water coping, linear hedges and open pergolas.
  for (const x of [46, 87])
    box(
      'Gardens gravel promenade',
      [x, -0.025, 177],
      [3.4, 0.05, 54],
      pavers[3],
      0,
      0.7,
    );
  for (const z of [151, 163, 191, 204])
    box(
      'Gardens cross walk',
      [66.5, -0.025, z],
      [44, 0.05, 2.6],
      pavers[4],
      0,
      0.7,
    );
  for (const x of [51, 82])
    for (const z of [160, 195]) {
      box('Gardens planted border', [x, 0.19, z], [2.8, 0.38, 7], M.soil);
      for (const dz of [-2.6, -1.3, 0, 1.3, 2.6])
        box(
          'Gardens clipped hedge',
          [x, 0.6, z + dz],
          [2.4, 0.55, 1.2],
          M.grass,
        );
    }
  for (const z of [157, 197]) {
    for (const x of [46, 87])
      for (const dx of [-1.3, 1.3])
        cylinder('Gardens pergola posts', [x + dx, 1.5, z], 0.075, 3, M.dark);
    for (let i = -7; i <= 7; i++)
      box(
        'Gardens shade slats',
        [66.5 + i * 2.9, 3.12, z],
        [0.11, 0.18, 3],
        M.wood,
      );
    box(
      'Gardens pergola beam',
      [66.5, 3.04, z - 1.2],
      [44, 0.18, 0.15],
      M.dark,
    );
    box(
      'Gardens pergola beam',
      [66.5, 3.04, z + 1.2],
      [44, 0.18, 0.15],
      M.dark,
    );
  }
}
