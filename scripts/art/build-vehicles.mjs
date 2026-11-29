import { KHRMaterialsClearcoat } from '../../.cache/art/node_modules/@gltf-transform/extensions/dist/index.js';
/* global console */
// Original unbranded coachwork. Separate compact and utility hard points, not
// scaled/recoloured derivatives of the licensed concept car.
import {
  Document,
  NodeIO,
} from '../../.cache/art/node_modules/@gltf-transform/core/dist/index.js';
import {
  dedup,
  weld,
  prune,
} from '../../.cache/art/node_modules/@gltf-transform/functions/dist/index.js';
import { tangentsFor } from './geometry-utils.mjs';
for (const kind of ['touring-suv', 'metro-hatch']) {
  const suv = kind === 'touring-suv',
    d = new Document(),
    buf = d.createBuffer(),
    scene = d.createScene(kind),
    root = d.createNode(kind);
  scene.addChild(root);
  const mat = (name, color, rough = 0.4, metal = 0, alpha = 1) => {
    let m = d
      .createMaterial(name)
      .setBaseColorFactor([...color, alpha])
      .setRoughnessFactor(rough)
      .setMetallicFactor(metal);
    if (alpha < 1) m.setAlphaMode('BLEND').setDoubleSided(true);
    return m;
  };
  const paint = mat(
      'multilayer ' + kind,
      suv ? [0.055, 0.1, 0.12] : [0.48, 0.32, 0.13],
      0.23,
      0.72,
    ),
    rubber = mat('tire rubber', [0.018, 0.021, 0.023], 0.87),
    trim = mat('satin polymer', [0.038, 0.045, 0.048], 0.56),
    chrome = mat('machined aluminium', [0.48, 0.52, 0.54], 0.26, 1),
    glass = mat(
      'laminated neutral automotive glass',
      [0.2, 0.27, 0.29],
      0.09,
      0,
      0.38,
    ),
    leather = mat('woven cabin upholstery', [0.14, 0.13, 0.1], 0.78),
    lamp = mat('headlamp reflector', [0.84, 0.89, 0.82], 0.18, 0.4),
    red = mat('red rear lens', [0.36, 0.018, 0.012], 0.2, 0.2);
  paint.setExtension(
    'KHR_materials_clearcoat',
    d
      .createExtension(KHRMaterialsClearcoat)
      .createClearcoat()
      .setClearcoatFactor(1)
      .setClearcoatRoughnessFactor(0.16),
  );
  const batches = new Map();
  let parent = root;
  function quad(name, q, m) {
    const key = parent.getName() + name + m.getName();
    let b = batches.get(key);
    if (!b) {
      b = { parent, name, m, p: [], n: [], uv: [], i: [] };
      batches.set(key, b);
    }
    let o = b.p.length / 3,
      u = q[1].map((v, i) => v - q[0][i]),
      v = q[2].map((v, i) => v - q[0][i]);
    let n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ],
      l = Math.hypot(...n);
    if (l < 1e-8) return;
    for (let p of q) {
      b.p.push(...p);
      b.n.push(...n.map((v) => v / l));
    }
    b.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // Rounded moulded parts: a subdivided bevelled cuboid, not six flat faces.
  function box(n, c, size, m) {
    const h = size.map((v) => v / 2),
      r = Math.min(...h) * 0.48,
      inner = h.map((v) => v - r),
      N = 4;
    const point = (axis, side, u, v) => {
      let q = [0, 0, 0],
        axes = [0, 1, 2].filter((a) => a !== axis);
      q[axis] = side * h[axis];
      q[axes[0]] = u * h[axes[0]];
      q[axes[1]] = v * h[axes[1]];
      const nearest = q.map((x, i) =>
          Math.max(-inner[i], Math.min(inner[i], x)),
        ),
        delta = q.map((x, i) => x - nearest[i]),
        len = Math.hypot(...delta);
      return q.map((_, i) => c[i] + nearest[i] + (delta[i] * r) / len);
    };
    for (let axis = 0; axis < 3; axis++)
      for (const side of [-1, 1])
        for (let i = 0; i < N; i++)
          for (let j = 0; j < N; j++) {
            let q = [
              [i, j],
              [i + 1, j],
              [i + 1, j + 1],
              [i, j + 1],
            ].map(([u, v]) =>
              point(axis, side, (u * 2) / N - 1, (v * 2) / N - 1),
            );
            if (side * (axis === 1 ? -1 : 1) < 0) q.reverse();
            quad(n, q, m);
          }
  }
  function rod(n, a, b, r, m, N = 12) {
    let v = b.map((x, i) => x - a[i]),
      len = Math.hypot(...v);
    v = v.map((x) => x / len);
    let t = Math.abs(v[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    let u = cross(v, t),
      l = Math.hypot(...u);
    u = u.map((x) => x / l);
    let w = cross(v, u);
    const p = (c, ang) =>
      c.map((x, i) => x + r * (u[i] * Math.cos(ang) + w[i] * Math.sin(ang)));
    for (let i = 0; i < N; i++) {
      let A = (i * 2 * Math.PI) / N,
        B = ((i + 1) * 2 * Math.PI) / N;
      quad(n, [p(a, A), p(a, B), p(b, B), p(b, A)], m);
      quad(n, [a, p(a, B), p(a, A), a], m);
      quad(n, [b, p(b, A), p(b, B), b], m);
    }
  }
  const L = suv ? 2.48 : 1.97,
    W = suv ? 1.0 : 0.88,
    roof = suv ? 1.78 : 1.49,
    front = suv ? 1.1 : 0.78,
    back = suv ? -1.75 : -1.32;
  // Continuous stamped side panels. The lower boundary follows the wheel
  // aperture: tyres no longer intersect a solid painted slab behind arch trim.
  const sections = [];
  for (let j = 0; j <= 100; j++) {
    const z = -L + (2 * L * j) / 100,
      t = z / L;
    const sw = 1 - 0.16 * Math.pow(Math.abs(t), 5),
      top = 1.035 - 0.2 * Math.pow(Math.abs(t), 6);
    sections.push([z, sw, top]);
  }
  const ring = ([z, sw, top]) => {
    const gap = Math.min(...[-L * 0.63, L * 0.63].map((w) => Math.abs(z - w)));
    const lower =
      gap < 0.435 ? 0.37 + Math.sqrt(0.435 * 0.435 - gap * gap) : 0.34;
    return [
      [-W * sw, lower, z],
      [-W * sw, 0.86 + Math.max(0, lower - 0.8), z],
      [-W * 0.92 * sw, top, z],
      [W * 0.92 * sw, top, z],
      [W * sw, 0.86 + Math.max(0, lower - 0.8), z],
      [W * sw, lower, z],
      [W * 0.78 * sw, 0.29, z],
      [-W * 0.78 * sw, 0.29, z],
    ];
  };
  for (let j = 0; j < sections.length - 1; j++) {
    const a = ring(sections[j]),
      b = ring(sections[j + 1]),
      z = (sections[j][0] + sections[j + 1][0]) / 2;
    for (let i = 0; i < 8; i++) {
      // Open cabin between the scuttle and tailgate, and open wheel wells.
      if (i === 2 && z > back && z < front) continue;
      if (
        [5, 7].includes(i) &&
        Math.min(...[-L * 0.63, L * 0.63].map((w) => Math.abs(z - w))) < 0.435
      )
        continue;
      quad(
        'sculpted coachwork',
        [a[i], b[i], b[(i + 1) % 8], a[(i + 1) % 8]],
        paint,
      );
    }
  }
  const a = ring(sections[0]),
    b = ring(sections.at(-1));
  for (let i = 1; i < 7; i++) {
    quad('rear cap', [a[0], a[i + 1], a[i], a[0]], paint);
    quad('front cap', [b[0], b[i], b[i + 1], b[0]], paint);
  }
  box(
    'cabin carpet',
    [0, 0.34, (front + back) / 2],
    [W * 1.7, 0.06, front - back],
    trim,
  );
  for (const side of [-1, 1]) {
    box(
      'padded door card',
      [side * W * 0.89, 0.72, (front + back) / 2],
      [0.07, 0.4, front - back - 0.2],
      leather,
    );
    box('door arm rest', [side * W * 0.8, 0.65, -0.1], [0.16, 0.08, 0.7], trim);
    box(
      'interior pull handle',
      [side * W * 0.78, 0.8, 0.04],
      [0.025, 0.06, 0.18],
      chrome,
    );
  }
  const rx = W * 0.75,
    rzF = front - 0.48,
    rzB = back + 0.32;
  box(
    'pressed roof panel',
    [0, roof, (rzF + rzB) / 2],
    [rx * 2, 0.07, rzF - rzB],
    paint,
  );
  quad(
    'windscreen',
    [
      [-rx, roof - 0.02, rzF],
      [rx, roof - 0.02, rzF],
      [W * 0.86, 1.01, front],
      [-W * 0.86, 1.01, front],
    ],
    glass,
  );
  quad(
    'rear glass',
    [
      [rx, roof - 0.02, rzB],
      [-rx, roof - 0.02, rzB],
      [-W * 0.86, 1.01, back],
      [W * 0.86, 1.01, back],
    ],
    glass,
  );
  for (const side of [-1, 1]) {
    let x = side * W * 0.91;
    quad(
      'side glass',
      [
        [x, 1.02, back],
        [x, 1.02, front],
        [side * rx, roof - 0.03, rzF],
        [side * rx, roof - 0.03, rzB],
      ],
      glass,
    );
    for (const [z, rz] of [
      [back, rzB],
      [front, rzF],
    ])
      rod(
        'swept window pillars',
        [x, 1.0, z],
        [side * rx, roof, rz],
        0.055,
        paint,
      );
    rod('B pillar', [x, 1.02, -0.38], [side * rx, roof, -0.38], 0.045, trim);
    rod('chrome belt line', [x, 1.01, back], [x, 1.01, front], 0.025, chrome);
    rod(
      'door shut line',
      [side * (W + 0.009), 0.42, -0.4],
      [side * (W + 0.009), 0.99, -0.4],
      0.009,
      trim,
      4,
    );
    rod(
      'pressed shoulder crease',
      [side * (W + 0.012), 0.83, -L * 0.7],
      [side * (W + 0.012), 0.83, L * 0.6],
      0.012,
      paint,
      6,
    );
    box(
      'rear pillar',
      [side * W * 0.85, (roof + 1.02) / 2, back + 0.18],
      [0.12, roof - 1.02, 0.22],
      paint,
    );
    box(
      'door handle',
      [side * (W + 0.015), 0.85, -0.2],
      [0.035, 0.055, 0.23],
      chrome,
    );
    box(
      'door handle rear',
      [side * (W + 0.015), 0.85, -1.05],
      [0.035, 0.055, 0.2],
      chrome,
    );
    rod(
      'side sill',
      [side * W, 0.39, -L + 0.3],
      [side * W, 0.39, L - 0.38],
      0.07,
      trim,
    );
    box(
      'mirror stalk',
      [side * (W + 0.1), 1.02, front - 0.18],
      [0.23, 0.045, 0.08],
      trim,
    );
    box(
      'mirror housing',
      [side * (W + 0.22), 1.06, front - 0.18],
      [0.23, 0.15, 0.24],
      paint,
    );
    box(
      'mirror silver',
      [side * (W + 0.22), 1.06, front - 0.305],
      [0.18, 0.1, 0.01],
      chrome,
    );
    for (const z of [back + 0.42, front - 0.95]) {
      box(
        'sewn seat cushion',
        [side * 0.4, 0.45, z],
        [0.57, 0.13, 0.57],
        leather,
      );
      box(
        'sculpted seat back',
        [side * 0.4, 0.76, z - 0.25],
        [0.56, 0.65, 0.14],
        leather,
      );
      box(
        'head restraint',
        [side * 0.4, 1.15, z - 0.24],
        [0.32, 0.22, 0.13],
        leather,
      );
    }
    if (suv)
      rod(
        'roof luggage rail',
        [side * rx, roof + 0.13, rzB + 0.12],
        [side * rx, roof + 0.13, rzF - 0.12],
        0.035,
        chrome,
      );
  }
  box('dashboard', [0, 0.88, front - 0.13], [1.53, 0.22, 0.38], trim);
  box('console display', [0, 1, front - 0.34], [0.25, 0.16, 0.025], trim);
  const screen = mat('instrument glass', [0.008, 0.024, 0.032], 0.17),
    glow = mat('backlit instruments', [0.36, 0.65, 0.65], 0.3);
  glow.setEmissiveFactor([0.12, 0.28, 0.28]);
  box(
    'instrument binnacle',
    [-0.4, 1.005, front - 0.29],
    [0.53, 0.14, 0.22],
    trim,
  );
  box(
    'instrument cluster',
    [-0.4, 1.02, front - 0.407],
    [0.43, 0.085, 0.012],
    screen,
  );
  for (const x of [-0.52, -0.28]) {
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24,
        b = ((i + 1) * Math.PI * 2) / 24;
      rod(
        'gauge bezel',
        [x + 0.041 * Math.cos(a), 1.02 + 0.041 * Math.sin(a), front - 0.415],
        [x + 0.041 * Math.cos(b), 1.02 + 0.041 * Math.sin(b), front - 0.415],
        0.0025,
        chrome,
        4,
      );
    }
    rod(
      'gauge needle',
      [x, 1.02, front - 0.42],
      [x + 0.025, 1.04, front - 0.42],
      0.002,
      glow,
      4,
    );
  }
  box(
    'infotainment glass',
    [0.07, 1.01, front - 0.36],
    [0.25, 0.15, 0.014],
    screen,
  );
  for (let i = 0; i < 5; i++)
    box(
      'display route line',
      [0.07, 0.96 + i * 0.022, front - 0.371],
      [0.17 - (i % 2) * 0.05, 0.003, 0.003],
      glow,
    );
  for (const x of [-0.67, 0.39, 0.66])
    for (let i = 0; i < 5; i++)
      box(
        'air vent slat',
        [x, 0.84 + i * 0.015, front - 0.331],
        [0.15, 0.005, 0.015],
        chrome,
      );
  box('centre tunnel', [0, 0.52, -0.1], [0.28, 0.29, 1.2], trim);
  rod('gear selector', [0, 0.65, 0.01], [0, 0.79, 0.06], 0.023, chrome, 12);
  box('gear grip', [0, 0.8, 0.06], [0.075, 0.04, 0.09], leather);
  for (const x of [-0.1, 0.1])
    box(
      'pedal pad',
      [-0.4 + x, 0.16, front - 0.1],
      [0.09, 0.13, 0.025],
      rubber,
    );
  parent = d
    .createNode('SteeringWheel')
    .setTranslation([-0.4, 0.9, front - 0.54]);
  root.addChild(parent);
  for (let i = 0; i < 48; i++) {
    const a = (i * 2 * Math.PI) / 48,
      b = ((i + 1) * 2 * Math.PI) / 48;
    rod(
      'leather steering rim',
      [0.17 * Math.cos(a), 0.17 * Math.sin(a), 0],
      [0.17 * Math.cos(b), 0.17 * Math.sin(b), 0],
      0.018,
      trim,
      8,
    );
  }
  for (const a of [0, Math.PI, Math.PI * 1.5])
    rod(
      'steering spoke',
      [0, 0, 0],
      [0.153 * Math.cos(a), 0.153 * Math.sin(a), 0],
      0.018,
      chrome,
      8,
    );
  box('steering airbag', [0, 0, -0.012], [0.1, 0.075, 0.05], leather);
  parent = root;
  for (const side of [-1, 1]) {
    box(
      'front light cluster',
      [side * W * 0.65, 0.64, L + 0.025],
      [W * 0.45, 0.11, 0.045],
      lamp,
    );
    box(
      'rear light lens',
      [side * W * 0.75, 0.77, -L - 0.01],
      [W * 0.27, 0.24, 0.05],
      red,
    );
  }
  box('lower grille', [0, 0.51, L + 0.02], [W * 1.2, 0.23, 0.06], trim);
  for (let i = -5; i <= 5; i++)
    box(
      'grille bars',
      [i * W * 0.1, 0.51, L + 0.055],
      [0.025, 0.19, 0.015],
      chrome,
    );
  box('front bumper', [0, 0.32, L - 0.01], [W * 1.65, 0.12, 0.13], trim);
  box('rear bumper', [0, 0.35, -L - 0.015], [W * 1.7, 0.16, 0.12], trim);
  box(
    'rear registration recess',
    [0, 0.68, -L - 0.02],
    [0.48, 0.18, 0.025],
    trim,
  );
  for (const side of [-1, 1])
    for (const [frontWheel, z] of [
      [true, L * 0.63],
      [false, -L * 0.63],
    ]) {
      parent = d
        .createNode(
          `Wheel${frontWheel ? 'Front' : 'Rear'}${side < 0 ? 'L' : 'R'}`,
        )
        .setTranslation([side * W, 0.37, z]);
      root.addChild(parent);
      // Lathed rounded tire: cross-section profile supplies sidewall and tread.
      const prof = [
        [-0.13, 0.25],
        [-0.14, 0.31],
        [-0.1, 0.37],
        [0.1, 0.37],
        [0.14, 0.31],
        [0.13, 0.25],
      ];
      for (let j = 0; j < prof.length; j++)
        for (let i = 0; i < 48; i++) {
          const p = (j, i) => [
            prof[j][0],
            prof[j][1] * Math.cos((i * Math.PI) / 24),
            prof[j][1] * Math.sin((i * Math.PI) / 24),
          ];
          quad(
            'tire carcass',
            [
              p(j, i),
              p(j, i + 1),
              p((j + 1) % prof.length, i + 1),
              p((j + 1) % prof.length, i),
            ],
            rubber,
          );
        }
      rod(
        'ventilated brake rotor',
        [-0.07, 0, 0],
        [0.07, 0, 0],
        0.22,
        trim,
        32,
      );
      for (let j = 0; j < 48; j++) {
        let A = (j * Math.PI) / 24,
          B = ((j + 1) * Math.PI) / 24;
        for (const r of [0.235, 0.26])
          rod(
            'turned alloy rim lip',
            [side * 0.15, r * Math.cos(A), r * Math.sin(A)],
            [side * 0.15, r * Math.cos(B), r * Math.sin(B)],
            0.012,
            chrome,
            6,
          );
      }

      for (let i = 0; i < 10; i++) {
        let a = (i * Math.PI) / 5;
        rod(
          'split forged spokes',
          [side * 0.15, 0, 0],
          [side * 0.15, 0.235 * Math.cos(a), 0.235 * Math.sin(a)],
          0.023,
          chrome,
          8,
        );
      }
      rod('hub', [-0.16, 0, 0], [0.16, 0, 0], 0.075, trim, 20);
      for (let i = 0; i < 48; i++) {
        let a = (i * Math.PI) / 24;
        rod(
          'tread block',
          [-0.08, 0.372 * Math.cos(a), 0.372 * Math.sin(a)],
          [0.08, 0.372 * Math.cos(a + 0.035), 0.372 * Math.sin(a + 0.035)],
          0.012,
          trim,
          4,
        );
      }
      parent = root;
      for (let j = 0; j < 28; j++) {
        const A = (j * Math.PI) / 28,
          B = ((j + 1) * Math.PI) / 28;
        rod(
          'sculpted wheel arch trim',
          [side * (W + 0.012), 0.37 + 0.4 * Math.sin(A), z + 0.4 * Math.cos(A)],
          [side * (W + 0.012), 0.37 + 0.4 * Math.sin(B), z + 0.4 * Math.cos(B)],
          0.032,
          trim,
          6,
        );
      }
    }
  for (const b of batches.values())
    if (!/glass|cap|grille|tread|needle|screen|vent/.test(b.name)) {
      const sum = new Map();
      for (let i = 0; i < b.p.length; i += 3) {
        const key = b.p
          .slice(i, i + 3)
          .map((v) => v.toFixed(5))
          .join(',');
        const n = sum.get(key) || [0, 0, 0];
        for (let k = 0; k < 3; k++) n[k] += b.n[i + k];
        sum.set(key, n);
      }
      for (let i = 0; i < b.p.length; i += 3) {
        const n = sum.get(
            b.p
              .slice(i, i + 3)
              .map((v) => v.toFixed(5))
              .join(','),
          ),
          l = Math.hypot(...n);
        for (let k = 0; k < 3; k++) b.n[i + k] = n[k] / l;
      }
    }
  const acc = (name, type, arr) =>
    d.createAccessor(name).setType(type).setArray(arr).setBuffer(buf);
  for (const b of batches.values()) {
    let p = d
      .createPrimitive()
      .setAttribute('POSITION', acc('positions', 'VEC3', new Float32Array(b.p)))
      .setAttribute('NORMAL', acc('normals', 'VEC3', new Float32Array(b.n)))
      .setAttribute('TEXCOORD_0', acc('uv', 'VEC2', new Float32Array(b.uv)))
      .setIndices(acc('indices', 'SCALAR', new Uint32Array(b.i)))
      .setMaterial(b.m);
    p.setAttribute(
      'TANGENT',
      acc('tangents', 'VEC4', tangentsFor(b.p, b.n, b.uv, b.i)),
    );
    b.parent.addChild(
      d.createNode(b.name).setMesh(d.createMesh(b.name).addPrimitive(p)),
    );
  }
  Object.assign(d.getRoot().getAsset(), {
    version: '2.0',
    generator: 'CodeVerse authored curved-panel coachwork',
    copyright:
      'Original unbranded CodeVerse vehicle geometry authored for this repository; no third-party model source',
  });
  await d.transform(dedup(), weld(), prune());
  await new NodeIO()
    .registerExtensions([KHRMaterialsClearcoat])
    .write('public/assets/city/' + kind + '.glb', d);
  console.log(kind, 'authored');
}
