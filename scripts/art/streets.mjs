import { publicRealm } from './public-realm.mjs';
// Authored connective tissue, using the same PBR construction kit as the landmark.
export function buildCityDetails({
  box,
  cylinder,
  quad,
  cityLight,
  M,
  pavers,
  contextBrick,
  roadAt,
  layout,
}) {
  const { AVENUES_X: xs, AVENUES_Z: zs, WORLD_BOUNDS: b } = layout;
  box(
    'city continuous landscape substrate',
    [(b.minX + b.maxX) / 2, -0.43, (b.minZ + b.maxZ) / 2],
    [b.maxX - b.minX, 0.08, b.maxZ - b.minZ],
    M.grass,
    0,
    0.25,
  );
  box(
    'city distant landform',
    [0, -0.65, 0],
    [1800, 0.08, 1800],
    M.grass,
    0,
    0.1,
  );
  // Non-overlapping road and pavement cells, never coplanar with the old civic site.
  const X = [
    b.minX,
    ...xs.flatMap((x) => [x - 7.7, x - 3.5, x + 3.5, x + 7.7]),
    -57,
    57,
    b.maxX,
  ].sort((a, b) => a - b);
  const Z = [
    b.minZ,
    ...zs.flatMap((z) => [
      z - (z === 28 ? 8.2 : 7.7),
      z - (z === 28 ? 4 : 3.5),
      z + (z === 28 ? 4 : 3.5),
      z + (z === 28 ? 8.2 : 7.7),
    ]),
    -60,
    74.5,
    b.maxZ,
  ].sort((a, b) => a - b);
  for (let i = 0; i < X.length - 1; i++)
    for (let j = 0; j < Z.length - 1; j++) {
      const x = (X[i] + X[i + 1]) / 2,
        z = (Z[j] + Z[j + 1]) / 2;
      if (x > -57 && x < 57 && z > -60 && z < 74.5) continue;
      const road = roadAt(x, z);
      const sidewalk = layout.roadDistance(x, z) < 4.2;
      box(
        road ? 'city aggregate carriageway' : 'city sawn sidewalk',
        [x, road ? -0.17 : -0.056, z],
        [X[i + 1] - X[i], road ? 0.04 : 0.1, Z[j + 1] - Z[j]],
        road ? M.asphalt : sidewalk ? pavers[(i + j) % 9] : M.grass,
        0,
        road ? 0.32 : 0.55,
      );
    }
  for (const x of xs)
    for (let z = b.minZ + 2; z < b.maxZ - 2; z += 1.8) {
      if (zs.some((v) => Math.abs(z - v) < 4.8)) continue;
      if (Math.abs(x) === 29 && z > -60 && z < 74) continue;
      for (const side of [-1, 1])
        box(
          'city granite curb units',
          [x + side * 3.5, -0.045, z],
          [0.22, 0.21, 1.76],
          M.stone,
        );
      if (Math.round((z - b.minZ - 2) / 1.8) % 2 === 0)
        box('city lane separator', [x, -0.143, z], [0.1, 0.009, 1.6], M.paint);
    }
  for (const z of zs)
    for (let x = b.minX + 2; x < b.maxX - 2; x += 1.8) {
      if (
        z === -180 &&
        layout.DRIVEWAYS.some((p) => Math.abs(x - p.x) < p.w / 2 + 1)
      )
        continue;
      if (xs.some((v) => Math.abs(x - v) < 4.8)) continue;
      if (Math.abs(x) < 90 && [-36, 28, 68].includes(z)) continue;
      for (const side of [-1, 1])
        box(
          'city cross-street curbs',
          [x, -0.045, z + side * (z === 28 ? 4 : 3.5)],
          [1.76, 0.21, 0.22],
          M.stone,
        );
      if (Math.round((x - b.minX - 2) / 1.8) % 2 === 0)
        box(
          'city road lane dashes',
          [x, -0.143, z],
          [1.6, 0.009, 0.1],
          M.paint,
        );
    }
  for (const x of xs)
    for (const z of zs) {
      if (Math.abs(x) === 29 && [-36, 28, 68].includes(z)) continue;
      for (const side of [-1, 1])
        for (let n = -3; n <= 3; n++) {
          box(
            'city zebra crossing',
            [x + n * 0.85, -0.138, z + side * 6.3],
            [0.48, 0.012, 2.25],
            M.paint,
          );
          box(
            'city intersection crossing',
            [x + side * 6.3, -0.138, z + n * 0.85],
            [2.25, 0.012, 0.48],
            M.paint,
          );
        }
      for (const side of [-1, 1]) {
        box(
          'city tactile warning surface',
          [x + side * 6.3, 0.005, z + 5.3],
          [2.2, 0.015, 0.65],
          pavers[1],
        );
        box(
          'city storm drain',
          [x + side * 3.3, -0.137, z + 10],
          [0.26, 0.014, 0.7],
          M.steel,
        );
        cityLight(x + side * 6.5, z + side * 9, -side, 0);
      }
    }
  box(
    'Central visitor bay paving',
    [18, -0.025, 21.5],
    [6.2, 0.05, 3.1],
    pavers[2],
    0,
    0.7,
  );
  for (const side of [-1, 1])
    box(
      'Central visitor bay marking',
      [18, 0.006, 21.5 + side * 1.4],
      [5.6, 0.012, 0.1],
      M.paint,
    );
  box(
    'Linden parking court',
    [-216, -0.056, -195],
    [40, 0.1, 12],
    M.asphalt,
    0,
    0.45,
  );
  box(
    'Linden parking entry',
    [-234, -0.056, -186],
    [5, 0.1, 10],
    M.asphalt,
    0,
    0.45,
  );
  for (const driveway of layout.DRIVEWAYS) {
    box(
      'dropped curb driveway apron',
      [driveway.x, -0.09, driveway.z],
      [driveway.w, 0.08, driveway.d],
      M.asphalt,
      0,
      0.6,
    );
  }
  for (const p of layout.PARKING_SPACES) {
    const at = (u, v, y) => [
      p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v,
      y,
      p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v,
    ];
    if (!p.id.startsWith('linden-parking'))
      box(
        'inset parking court',
        at(0, 0, -0.035),
        [3.2, 0.06, 6.4],
        M.asphalt,
        p.yaw,
        0.55,
      );
    for (const side of [-1, 1])
      box(
        'parking bay side line',
        at(side * 1.4, 0, 0.008),
        [0.1, 0.012, 5.6],
        M.paint,
        p.yaw,
      );
    box(
      'parking bay end marking',
      at(0, -2.8, 0.008),
      [2.8, 0.012, 0.1],
      M.paint,
      p.yaw,
    );
    if (p.id !== 'linden-parking-2')
      box(
        'parking bay wheel stop',
        at(0, 2.6, 0.07),
        [1.8, 0.14, 0.18],
        M.basalt,
        p.yaw,
      );
  }
  // Functional signal heads: pole/housing geometry is batched offline; the
  // nearby lenses are driven at runtime from the same junction phase clock.
  for (const p of layout.SIGNAL_POLES) {
    cylinder('city signal post', [p.x, 1.75, p.z], 0.065, 3.5, M.steel, 10);
    box(
      'city signal foundation',
      [p.x, 0.08, p.z],
      [0.27, 0.16, 0.27],
      M.basalt,
    );
    box(
      'city signal head',
      [p.x, 3.55, p.z],
      [0.31, 0.93, 0.24],
      M.dark,
      p.yaw,
    );
    for (let i = 0; i < 3; i++)
      box(
        'city signal sun visor',
        [
          p.x + Math.sin(p.yaw) * 0.1,
          3.94 - i * 0.25,
          p.z + Math.cos(p.yaw) * 0.1,
        ],
        [0.29, 0.04, 0.32],
        M.dark,
        p.yaw,
      );
  }
  for (const x of xs)
    for (const z of zs)
      for (const side of [-1, 1]) {
        box(
          'junction stop line EW',
          [x + side * 8.1, -0.135, z - side * 1.75],
          [0.18, 0.014, 3.15],
          M.paint,
        );
        box(
          'junction stop line NS',
          [x + side * 1.75, -0.135, z + side * 8.1],
          [3.15, 0.014, 0.18],
          M.paint,
        );
      }
  // Formal park: central reflecting pool, clear 3m promenade, planted lawns and benches.
  for (const [x, z, w, d] of [
    [55, 173, 16, 30],
    [80, 178, 15, 42],
  ])
    box(
      'River Gardens raised lawn',
      [x, 0.005, z],
      [w, 0.04, d],
      M.grass,
      0,
      0.5,
    );
  box('River Gardens pool stone rim', [67, 0.12, 177], [7, 0.24, 29], M.stone);
  box(
    'River Gardens still water',
    [67, 0.245, 177],
    [6.2, 0.015, 28.2],
    M.water,
  );
  for (const z of [154, 169, 186, 202])
    for (const x of [43, 90]) {
      box('park timber bench seat', [x, 0.48, z], [2.1, 0.1, 0.55], M.wood);
      for (const dx of [-0.8, 0.8])
        box(
          'park bench steel feet',
          [x + dx, 0.23, z],
          [0.08, 0.46, 0.45],
          M.dark,
        );
      box(
        'park bench backrest',
        [x, 0.83, z + 0.25],
        [2.1, 0.12, 0.07],
        M.wood,
      );
    }
  // Connect every entrance forecourt to a street sidewalk; no isolated buildings.
  for (const p of layout.WORLD_PARCELS) {
    if (p.style === 'shoprow') continue;
    const front = p.z + p.d / 2 + 2,
      street = zs.find((z) => z > front + 1);
    if (street) {
      const end = street - 3.5;
      box(
        p.id + ' entrance walk',
        [p.x, -0.055, (front + end) / 2],
        [3, 0.1, end - front],
        pavers[3],
        0,
        0.55,
      );
    }
    if (p.district === 'Harbour Works' && street) {
      const end = street - 4.25,
        depth = end - front;
      if (depth > 1) {
        box(
          p.id + ' service court',
          [p.x, -0.065, (front + end) / 2],
          [p.w, 0.1, depth],
          M.asphalt,
          0,
          0.6,
        );
        for (let u = -p.w / 2 + 3; u < p.w / 2 - 2; u += 6) {
          box(
            p.id + ' marked goods bay',
            [p.x + u, -0.008, end - 2.4],
            [0.1, 0.014, 4],
            M.paint,
          );
          box(
            p.id + ' loading bay end',
            [p.x + u + 2.5, -0.008, end - 4.4],
            [5, 0.014, 0.1],
            M.paint,
          );
          for (const dx of [-2, 2])
            cylinder(
              p.id + ' loading bollard',
              [p.x + u + dx, 0.42, front],
              0.07,
              0.84,
              M.steel,
              10,
            );
        }
        box(
          p.id + ' service yard drainage',
          [p.x, -0.008, end - 0.4],
          [p.w, 0.014, 0.18],
          M.steel,
        );
      }
    }
    for (const side of [-1, 1]) {
      box(
        p.id + ' entrance planter',
        [p.x + side * 3.1, 0.3, front - 0.3],
        [1.1, 0.6, 1.1],
        M.stone,
      );
      box(
        p.id + ' planter soil',
        [p.x + side * 3.1, 0.61, front - 0.3],
        [0.95, 0.025, 0.95],
        M.soil,
      );
    }
  }
  publicRealm({ box, quad, cylinder, M, pavers, layout });
  // Physical perimeter is distant and visible, rather than the former short invisible limits.
  for (const x of [b.minX, b.maxX])
    box(
      'outer city retaining wall',
      [x, 0.6, (b.minZ + b.maxZ) / 2],
      [0.5, 1.2, b.maxZ - b.minZ],
      contextBrick,
    );
  for (const z of [b.minZ, b.maxZ])
    box(
      'outer city retaining wall',
      [(b.minX + b.maxX) / 2, 0.6, z],
      [b.maxX - b.minX, 1.2, 0.5],
      contextBrick,
    );
  // Bus shelters and parking bays, placed deliberately on the market avenue.
  for (const x of [-85, 85]) {
    box('bus shelter roof', [x, 2.7, 35], [6, 0.18, 2.5], M.dark);
    for (const dx of [-2.7, 2.7])
      cylinder(
        'bus shelter uprights',
        [x + dx, 1.35, 35.7],
        0.045,
        2.7,
        M.steel,
      );
    box('bus shelter bench', [x, 0.5, 35.7], [4.7, 0.09, 0.45], M.wood);
  }
  for (const x of [-86, 85, 122, 148])
    box(
      'market parking pad',
      [x + 3.9, -0.06, 133],
      [10.4, 0.1, 6],
      M.asphalt,
      0,
      0.32,
    );
  for (const x of [-86, 85, 122, 148])
    for (let i = 0; i < 4; i++) {
      box(
        'parking bay end',
        [x + i * 2.6, 0.007, 133],
        [0.09, 0.015, 4.5],
        M.paint,
      );
      box(
        'parking wheel stop',
        [x + i * 2.6 + 1.3, 0.08, 131.2],
        [1.6, 0.16, 0.15],
        M.stone,
      );
    }
}
